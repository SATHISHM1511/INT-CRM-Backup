import pool from "./config/pgPool.js";

const testTaskCreation = async () => {
    try {
        console.log("🧪 Testing task creation with status field...\n");

        const testData = {
            title: "Test Task",
            description: "Test Description",
            deadline: "15-12-2025",
            status: "In Progress",
            employee_name: "Test Employee",
            employee_email: "test@example.com",
            assigned_by: "test@example.com",
            created_by_name: "Test Employee"
        };

        console.log("📝 Test data:", testData);

        const result = await pool.query(
            `
      INSERT INTO tasks (
        title, 
        description, 
        deadline, 
        status, 
        employee_name, 
        employee_email,
        assigned_by, 
        created_by_name, 
        created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      RETURNING *
      `,
            [
                testData.title,
                testData.description,
                testData.deadline,
                testData.status,
                testData.employee_name,
                testData.employee_email,
                testData.assigned_by,
                testData.created_by_name
            ]
        );

        console.log("\n✅ Task created successfully!");
        console.log("📋 Created task:", result.rows[0]);
        console.log("\n🎯 Status value in DB:", result.rows[0].status);

    } catch (err) {
        console.error("\n❌ Error:", err.message);
        console.error("Details:", err);
    } finally {
        pool.end();
    }
};

testTaskCreation();
