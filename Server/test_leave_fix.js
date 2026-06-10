
import pool from "./config/pgPool.js";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import EmployeeLeave from "./models/EmployeeLeave.model.js";

dotenv.config();

const run = async () => {
    console.log("🧪 Testing Leave Application Identity Fix...");

    // 1. Pick a random employee who has an account
    const res = await pool.query("SELECT * FROM employees LIMIT 1");
    if (res.rows.length === 0) {
        console.error("❌ No employees found to test with.");
        process.exit(1);
    }
    const emp = res.rows[0];
    console.log(`👤 Selected Employee: ${emp.employee_name} (ID: ${emp.employee_id}, Email: ${emp.email})`);

    // 2. Generate a Token manually (simulating login)
    const token = jwt.sign(
        { id: emp.employee_id, name: emp.employee_name, email: emp.email, role: "employee" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );

    // 3. Simulate Request to /apply Logic
    // Since we can't easily fetch via HTTP locally without server running (it is running but we want strict control),
    // we will simulate the logic that is INSIDE the route handle, or use fetch if server is reachable.
    // Let's use fetch against localhost:5000 since the user said it is running.

    try {
        const response = await fetch("http://localhost:5000/api/leave/apply", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                leave_type: "One Day",
                leave_date: new Date().toISOString().split('T')[0],
                reason: "Test Leave Identity Fix",
                total_days: 1
                // We intentionally DO NOT send employee_id, or send a WRONG one to prove it is ignored
                // employee_id: 99999 
            })
        });

        const data = await response.json();

        if (response.ok) {
            console.log("✅ Leave Applied Successfully via API!");
            console.log("📝 Response Data:", data);

            if (data.leave.employee_name === emp.employee_name && data.leave.employee_id === emp.employee_id) {
                console.log("✅ VERIFIED: Name and ID match the Token User (not body).");

                // Cleanup
                await EmployeeLeave.destroy({ where: { id: data.leave.id } });
                console.log("🧹 Test leave record deleted.");

            } else {
                console.error("❌ MISMATCH: Response name/id does not match token user!");
                console.error(`Expected: ${emp.employee_name} (${emp.employee_id})`);
                console.error(`Got: ${data.leave.employee_name} (${data.leave.employee_id})`);
            }

        } else {
            console.error("❌ API Request Failed:", data);
        }

    } catch (err) {
        console.error("❌ Network/Script Error:", err);
    } finally {
        pool.end();
    }
};

run();
