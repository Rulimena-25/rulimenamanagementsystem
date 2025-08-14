const express = require("express");
const router = express.Router();
const authService = require("../services/authService");

// Get all SIP extensions (admin only)
router.get("/extensions", authService.authenticateToken.bind(authService), authService.requireAdmin.bind(authService), async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const result = await pool.query("SELECT * FROM sip_extensions ORDER BY created_at DESC");
    res.json({ success: true, extensions: result.rows });
  } catch (error) {
    console.error("Error fetching SIP extensions:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Add new SIP extension (admin only)
router.post("/extensions", authService.authenticateToken.bind(authService), authService.requireAdmin.bind(authService), async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { extension, secret, agent_id, display_name, context, type, host, canreinvite, qualify } = req.body;
    
    const result = await pool.query(
      "INSERT INTO sip_extensions (extension, secret, agent_id, display_name, context, type, host, canreinvite, qualify) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *",
      [extension, secret, agent_id, display_name, context, type, host, canreinvite, qualify]
    );
    
    res.status(201).json({ success: true, extension: result.rows[0] });
  } catch (error) {
    console.error("Error adding SIP extension:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Update SIP extension (admin only)
router.put("/extensions/:id", authService.authenticateToken.bind(authService), authService.requireAdmin.bind(authService), async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { id } = req.params;
    const { extension, secret, agent_id, display_name, context, type, host, canreinvite, qualify } = req.body;
    
    const result = await pool.query(
      "UPDATE sip_extensions SET extension = $1, secret = $2, agent_id = $3, display_name = $4, context = $5, type = $6, host = $7, canreinvite = $8, qualify = $9, updated_at = CURRENT_TIMESTAMP WHERE id = $10 RETURNING *",
      [extension, secret, agent_id, display_name, context, type, host, canreinvite, qualify, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Extension not found" });
    }
    
    res.json({ success: true, extension: result.rows[0] });
  } catch (error) {
    console.error("Error updating SIP extension:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Delete SIP extension (admin only)
router.delete("/extensions/:id", authService.authenticateToken.bind(authService), authService.requireAdmin.bind(authService), async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { id } = req.params;
    
    const result = await pool.query("DELETE FROM sip_extensions WHERE id = $1 RETURNING *", [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Extension not found" });
    }
    
    res.json({ success: true, message: "Extension deleted successfully" });
  } catch (error) {
    console.error("Error deleting SIP extension:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get SIP server settings
router.get("/server-settings", authService.authenticateToken.bind(authService), authService.requireAdmin.bind(authService), async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const result = await pool.query("SELECT * FROM sip_server_settings LIMIT 1");
    res.json({ success: true, settings: result.rows[0] || {} });
  } catch (error) {
    console.error("Error fetching SIP server settings:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Update SIP server settings
router.put("/server-settings", authService.authenticateToken.bind(authService), authService.requireAdmin.bind(authService), async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { server_ip, server_port, domain, codec, dtmf_mode, nat, qualify } = req.body;
    
    // Assuming there's only one row for global settings, update it
    const result = await pool.query(
      "UPDATE sip_server_settings SET server_ip = $1, server_port = $2, domain = $3, codec = $4, dtmf_mode = $5, nat = $6, qualify = $7, updated_at = CURRENT_TIMESTAMP RETURNING *",
      [server_ip, server_port, domain, codec, dtmf_mode, nat, qualify]
    );
    
    res.json({ success: true, settings: result.rows[0] });
  } catch (error) {
    console.error("Error updating SIP server settings:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;

