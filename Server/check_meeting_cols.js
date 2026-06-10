
import pgPool from "./config/pgPool.js";

async function check() {
    try {
        const res = await pgPool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'meetings'");
        console.log("Columns in 'meetings':", res.rows.map(r => r.column_name));

        const res2 = await pgPool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'meeting_participants'");
        console.log("Columns in 'meeting_participants':", res2.rows.map(r => r.column_name));
    } catch (e) {
        console.error(e);
    } finally {
        process.exit();
    }
}
check();
