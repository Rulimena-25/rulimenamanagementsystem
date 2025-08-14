const { Pool } = require('pg');

const pool = new Pool({
  user: 'rmsuser',
  host: 'localhost',
  database: 'rmsdb',
  password: 'rmspassword',
  port: 5432,
});

class CampaignDistributionService {
  
  // Distribute leads to agents based on AgentID and ProductID
  async distributeLeadsToAgents(campaignId, leads) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Get campaign details
      const campaignResult = await client.query(
        'SELECT * FROM campaigns WHERE id = $1',
        [campaignId]
      );
      
      if (campaignResult.rows.length === 0) {
        throw new Error('Campaign not found');
      }
      
      const campaign = campaignResult.rows[0];
      
      // Get all agents for this campaign
      const agentsResult = await client.query(
        'SELECT * FROM agents WHERE status = $1',
        ['available']
      );
      
      const agents = agentsResult.rows;
      
      if (agents.length === 0) {
        throw new Error('No available agents found');
      }
      
      // Distribution logic
      const distributionResults = [];
      
      for (const lead of leads) {
        // Find agent by AgentID if specified in lead data
        let assignedAgent = null;
        
        if (lead.agent_id) {
          assignedAgent = agents.find(agent => agent.id === parseInt(lead.agent_id));
        }
        
        // If no specific agent or agent not found, use round-robin distribution
        if (!assignedAgent) {
          // Get agent with least assigned leads for this campaign
          const agentLoadResult = await client.query(`
            SELECT a.id, a.name, COUNT(l.id) as lead_count
            FROM agents a
            LEFT JOIN leads l ON a.id = l.assigned_agent_id AND l.campaign_id = $1
            WHERE a.status = 'available'
            GROUP BY a.id, a.name
            ORDER BY lead_count ASC, a.id ASC
            LIMIT 1
          `, [campaignId]);
          
          if (agentLoadResult.rows.length > 0) {
            assignedAgent = agentLoadResult.rows[0];
          } else {
            assignedAgent = agents[0]; // Fallback to first agent
          }
        }
        
        // Insert lead with assigned agent
        const leadResult = await client.query(`
          INSERT INTO leads (
            campaign_id, customer_id, product_id, phone_number, phone_number_2,
            assigned_agent_id, status, priority, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
          RETURNING *
        `, [
          campaignId,
          lead.customer_id || `CUST_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          lead.product_id || 'DEFAULT',
          lead.phone_number,
          lead.phone_number_2 || null,
          assignedAgent.id,
          'new',
          lead.priority || 3
        ]);
        
        distributionResults.push({
          lead: leadResult.rows[0],
          assigned_agent: assignedAgent
        });
        
        // Log distribution activity
        await client.query(`
          INSERT INTO agent_activities (
            agent_id, activity_type, description, campaign_id, lead_id, created_at
          ) VALUES ($1, $2, $3, $4, $5, NOW())
        `, [
          assignedAgent.id,
          'lead_assigned',
          `Lead ${leadResult.rows[0].id} assigned to agent`,
          campaignId,
          leadResult.rows[0].id
        ]);
      }
      
      // Update campaign statistics
      await client.query(`
        UPDATE campaigns 
        SET total_leads = (SELECT COUNT(*) FROM leads WHERE campaign_id = $1),
            updated_at = NOW()
        WHERE id = $1
      `, [campaignId]);
      
      await client.query('COMMIT');
      
      return {
        success: true,
        distributed_count: distributionResults.length,
        distributions: distributionResults
      };
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  
  // Get distribution statistics for a campaign
  async getCampaignDistributionStats(campaignId) {
    const client = await pool.connect();
    
    try {
      const result = await client.query(`
        SELECT 
          a.id as agent_id,
          a.name as agent_name,
          COUNT(l.id) as assigned_leads,
          COUNT(CASE WHEN l.status = 'completed' THEN 1 END) as completed_leads,
          COUNT(CASE WHEN l.status = 'contacted' THEN 1 END) as contacted_leads,
          COUNT(CASE WHEN l.status = 'new' THEN 1 END) as pending_leads
        FROM agents a
        LEFT JOIN leads l ON a.id = l.assigned_agent_id AND l.campaign_id = $1
        GROUP BY a.id, a.name
        ORDER BY assigned_leads DESC
      `, [campaignId]);
      
      return result.rows;
    } finally {
      client.release();
    }
  }
  
  // Redistribute leads from one agent to another
  async redistributeLeads(fromAgentId, toAgentId, campaignId, leadIds = null) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      let query = `
        UPDATE leads 
        SET assigned_agent_id = $1, updated_at = NOW()
        WHERE assigned_agent_id = $2 AND campaign_id = $3 AND status IN ('new', 'callback')
      `;
      let params = [toAgentId, fromAgentId, campaignId];
      
      if (leadIds && leadIds.length > 0) {
        query += ` AND id = ANY($4)`;
        params.push(leadIds);
      }
      
      const result = await client.query(query + ' RETURNING *', params);
      
      // Log redistribution activities
      for (const lead of result.rows) {
        await client.query(`
          INSERT INTO agent_activities (
            agent_id, activity_type, description, campaign_id, lead_id, created_at
          ) VALUES ($1, $2, $3, $4, $5, NOW())
        `, [
          toAgentId,
          'lead_reassigned',
          `Lead ${lead.id} reassigned from agent ${fromAgentId}`,
          campaignId,
          lead.id
        ]);
      }
      
      await client.query('COMMIT');
      
      return {
        success: true,
        redistributed_count: result.rows.length,
        leads: result.rows
      };
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  
  // Auto-balance lead distribution across agents
  async autoBalanceDistribution(campaignId) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Get current distribution
      const distributionStats = await this.getCampaignDistributionStats(campaignId);
      const activeAgents = distributionStats.filter(stat => stat.assigned_leads > 0);
      
      if (activeAgents.length < 2) {
        return { success: true, message: 'No balancing needed' };
      }
      
      // Calculate average leads per agent
      const totalLeads = activeAgents.reduce((sum, agent) => sum + parseInt(agent.assigned_leads), 0);
      const averageLeads = Math.floor(totalLeads / activeAgents.length);
      
      // Find agents with excess leads and agents with deficit
      const excessAgents = activeAgents.filter(agent => parseInt(agent.assigned_leads) > averageLeads + 1);
      const deficitAgents = activeAgents.filter(agent => parseInt(agent.assigned_leads) < averageLeads);
      
      const redistributions = [];
      
      for (const excessAgent of excessAgents) {
        const excessCount = parseInt(excessAgent.assigned_leads) - averageLeads;
        
        // Get leads to redistribute (prioritize 'new' status)
        const leadsToRedistribute = await client.query(`
          SELECT id FROM leads 
          WHERE assigned_agent_id = $1 AND campaign_id = $2 AND status IN ('new', 'callback')
          ORDER BY status DESC, created_at ASC
          LIMIT $3
        `, [excessAgent.agent_id, campaignId, excessCount]);
        
        if (leadsToRedistribute.rows.length > 0) {
          const leadIds = leadsToRedistribute.rows.map(row => row.id);
          
          // Find deficit agent to receive leads
          const targetAgent = deficitAgents.find(agent => 
            parseInt(agent.assigned_leads) < averageLeads
          );
          
          if (targetAgent) {
            const redistResult = await this.redistributeLeads(
              excessAgent.agent_id,
              targetAgent.agent_id,
              campaignId,
              leadIds
            );
            
            redistributions.push({
              from_agent: excessAgent.agent_name,
              to_agent: targetAgent.agent_name,
              leads_moved: redistResult.redistributed_count
            });
            
            // Update deficit agent's count
            targetAgent.assigned_leads = parseInt(targetAgent.assigned_leads) + redistResult.redistributed_count;
          }
        }
      }
      
      await client.query('COMMIT');
      
      return {
        success: true,
        redistributions: redistributions,
        message: `Balanced distribution across ${activeAgents.length} agents`
      };
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

module.exports = new CampaignDistributionService();

