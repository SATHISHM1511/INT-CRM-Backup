import pool from './config/pgPool.js';

async function checkProject() {
    try {
        const projects = await pool.query("SELECT id, title FROM projects WHERE title ILIKE 'the'");
        console.log("PROJECTS:", JSON.stringify(projects.rows, null, 2));

        if (projects.rows.length > 0) {
            const members = await pool.query("SELECT * FROM project_members WHERE project_id = $1", [projects.rows[0].id]);
            console.log("MEMBERS:", JSON.stringify(members.rows, null, 2));
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkProject();
