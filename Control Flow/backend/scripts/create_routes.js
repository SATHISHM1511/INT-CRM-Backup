const fs = require('fs');
const path = require('path');

const routes = [
    'companyRoutes', 'announcementRoutes', 'billingRoutes',
    'activityRoutes', 'userRoutes', 'supportRoutes', 'settingsRoutes'
];

const content = (name) => `const express = require('express');
const router = express.Router();

router.get('/', (req, res) => {
  res.json({ message: '${name} API working' });
});

module.exports = router;`;

routes.forEach(r => {
    const filePath = path.join(__dirname, '../routes', `${r}.js`);
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, content(r));
        console.log(`Created ${r}.js`);
    } else {
        console.log(`Skipped ${r}.js (exists)`);
    }
});
