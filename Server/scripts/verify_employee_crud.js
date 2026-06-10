const BASE_URL = "http://localhost:5000/api";

// Helper to login as admin
async function loginAdmin() {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "testadmin@madeit.com", password: "123456" })
  });
  const data = await res.json();
  return data.token;
}

(async () => {
  try {
    console.log("Logging in as Admin...");
    const token = await loginAdmin();
    if (!token) throw new Error("Login failed");
    console.log("✅ Admin Logged In");

    // 1. CREATE
    console.log("Creating Employee...");
    const createRes = await fetch(`${BASE_URL}/admin/create-employee`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        name: "Test Employee " + Date.now(),
        personal_email: `test${Date.now()}_${Math.floor(Math.random() * 1000)}@gmail.com`,
        company_email: `emp${Date.now()}_${Math.floor(Math.random() * 1000)}@madeit.com`,
        company_email_password: "password123",
        website_pass: "123456",
        role: "Developer",
        status: "Contract"
      })
    });

    if (!createRes.ok) {
      const text = await createRes.text();
      throw new Error(`Create failed: ${createRes.status} ${createRes.statusText} - ${text}`);
    }

    const createData = await createRes.json();
    console.log("Create Response:", createData);
    const empId = createData.employeeId;

    // 2. READ
    console.log("Fetching Employees...");
    const getRes = await fetch(`${BASE_URL}/admin/employees`, {
      headers: { "Authorization": `Bearer ${token}` }
    });

    if (!getRes.ok) {
      const text = await getRes.text();
      throw new Error(`Fetch failed: ${getRes.status} ${getRes.statusText} - ${text}`);
    }

    const employees = await getRes.json();
    const createdEmp = employees.find(e => e.id === empId);
    if (!createdEmp) {
      console.log("Employees found:", employees.map(e => e.id));
      throw new Error(`Employee ${empId} not found in list`);
    }
    console.log("✅ Employee found in list:", createdEmp.name);

    // 3. UPDATE
    console.log("Updating Employee...");
    const updateRes = await fetch(`${BASE_URL}/admin/employees/${empId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        name: createdEmp.name + " Updated",
        role: "Senior Developer",
        status: "Permanent",
        company_email: createdEmp.company_email,
        personal_email: createdEmp.personal_email
      })
    });

    if (!updateRes.ok) {
      const text = await updateRes.text();
      throw new Error(`Update failed: ${updateRes.status} ${updateRes.statusText} - ${text}`);
    }
    console.log("✅ Employee updated");

    // Verify Update
    const getRes2 = await fetch(`${BASE_URL}/admin/employees`, {
      headers: { "Authorization": `Bearer ${token}` }
    });
    const employees2 = await getRes2.json();
    const updatedEmp = employees2.find(e => e.id === empId);
    if (updatedEmp.role !== "Senior Developer") throw new Error("Update not reflected");
    console.log("✅ Update verified");

    // 4. DELETE
    console.log("Deleting Employee...");
    const deleteRes = await fetch(`${BASE_URL}/admin/employees/${empId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` }
    });

    if (!deleteRes.ok) {
      const text = await deleteRes.text();
      throw new Error(`Delete failed: ${deleteRes.status} ${deleteRes.statusText} - ${text}`);
    }
    console.log("✅ Employee deleted");

    // Verify Delete
    const getRes3 = await fetch(`${BASE_URL}/admin/employees`, {
      headers: { "Authorization": `Bearer ${token}` }
    });
    const employees3 = await getRes3.json();
    const deletedEmp = employees3.find(e => e.id === empId);
    if (deletedEmp) throw new Error("Employee still exists");
    console.log("✅ Delete verified");

  } catch (err) {
    console.error("Error:", err);
  }
})();
