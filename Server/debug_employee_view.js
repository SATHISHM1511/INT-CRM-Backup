


async function run() {
    const email = "sathishm1517@gmail.com";
    const password = "12345"; // From history

    console.log("1. Logging in...");
    const loginRes = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    });

    if (!loginRes.ok) {
        console.error("Login Failed:", await loginRes.text());
        return;
    }

    const loginData = await loginRes.json();
    const token = loginData.token;
    const user = loginData.user;
    console.log("Login Success. Token acquired.");
    console.log("User Data:", user);

    console.log("2. Fetching My Leaves...");
    const leaveRes = await fetch(`http://localhost:5000/api/leave/my-leaves/${user.id}`, {
        headers: { "Authorization": `Bearer ${token}` }
    });

    if (!leaveRes.ok) {
        console.error("Fetch Leaves Failed:", await leaveRes.text());
        return;
    }

    const leaves = await leaveRes.json();
    console.log(`Leaves Fetched: ${leaves.length}`);
    // console.log(JSON.stringify(leaves, null, 2));

    console.log("3. Fetching Summary...");
    const summaryRes = await fetch(`http://localhost:5000/api/leave/summary/${user.id}`, {
        headers: { "Authorization": `Bearer ${token}` }
    });

    if (!summaryRes.ok) {
        console.error("Fetch Summary Failed:", await summaryRes.text());
    } else {
        const summary = await summaryRes.json();
        console.log("Summary Fetched:", summary);
    }

}

run();
