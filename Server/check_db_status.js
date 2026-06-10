
import pgPool from "./config/pgPool.js";

async function run() {
    try {
        console.log("--- CHECKING MEETINGS ---");
        const res = await pgPool.query("SELECT id, title, meeting_time, created_by FROM meetings ORDER BY meeting_time DESC LIMIT 5");
        console.table(res.rows);

        console.log("--- CHECKING PARTICIPANTS ---");
        const res2 = await pgPool.query("SELECT * FROM meeting_participants LIMIT 5");
        console.table(res2.rows);

    } catch (e) { console.error(e); }
    process.exit();
}
run();
