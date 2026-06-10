const jwt = require("jsonwebtoken");

const verifySuperAdmin = (req, res, next) => {
    const token = req.header("Authorization");

    if (!token) return res.status(401).json({ message: "Access Denied" });

    try {
        const verified = jwt.verify(token.replace("Bearer ", ""), process.env.JWT_SECRET);

        if (verified.role !== "super_admin") {
            return res.status(403).json({ message: "Forbidden: Super Admin Access Only" });
        }

        req.user = verified;
        next();
    } catch (err) {
        res.status(400).json({ message: "Invalid Token" });
    }
};

module.exports = verifySuperAdmin;
