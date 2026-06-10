import dotenv from "dotenv";
dotenv.config();

console.log("--- ENV CHECK ---");
console.log(`EMAIL_USER: [${process.env.EMAIL_USER}]`);
console.log(`SMTP_HOST: [${process.env.SMTP_HOST}]`);
console.log(`SMTP_PORT: [${process.env.SMTP_PORT}]`);
console.log(`EMAIL_PASS raw: [${process.env.EMAIL_PASS}]`);
if (process.env.EMAIL_PASS) {
    console.log(`EMAIL_PASS trim: [${process.env.EMAIL_PASS.trim()}]`);
    console.log(`Length raw: ${process.env.EMAIL_PASS.length}`);
    console.log(`Length trim: ${process.env.EMAIL_PASS.trim().length}`);
}
