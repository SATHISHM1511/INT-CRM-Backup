import { notifyUser } from './controllers/moduleStatusController.js';

const mockIo = {
    to: () => ({ emit: () => { } })
};

async function testNotify() {
    try {
        console.log("Sending test notification for user 1 projects...");
        await notifyUser({ userId: 1, role: 'employee', module: 'projects' }, mockIo);
        console.log("Done.");
        process.exit(0);
    } catch (err) {
        console.error("Test Error:", err);
        process.exit(1);
    }
}

testNotify();
