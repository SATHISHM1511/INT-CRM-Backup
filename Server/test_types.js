import sequelize from "./config/db.js";
sequelize.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name IN ('admins', 'employee_leaves') AND column_name IN ('id', 'admin_id')").then(res => {
    console.log(res[0]);
    process.exit(0);
}).catch(e => {
    console.error(e);
    process.exit(1);
});
