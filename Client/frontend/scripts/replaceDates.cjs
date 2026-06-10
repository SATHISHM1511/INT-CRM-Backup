const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, '../src');

function walkDir(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat && stat.isDirectory()) {
            results = results.concat(walkDir(filePath));
        } else if (filePath.endsWith('.js') || filePath.endsWith('.jsx')) {
            results.push(filePath);
        }
    });
    return results;
}

const files = walkDir(srcDir);

let changedFiles = 0;

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let originalContent = content;

    // We want to replace basic occurrences.
    // Replace: new Date(x).toLocaleDateString()
    // with: formatDateOnly(x)
    content = content.replace(/new\s+Date\(([^)]+)\)\.toLocaleDateString\(\)/g, "formatDateOnly($1)");

    // Replace: new Date(x).toLocaleTimeString(y)
    content = content.replace(/new\s+Date\(([^)]+)\)\.toLocaleTimeString\([^)]*\)/g, "formatTimeOnly($1)");
    
    // Replace: new Date(x).toLocaleString(...)
    content = content.replace(/new\s+Date\(([^)]+)\)\.toLocaleString\([^)]*\)/g, "formatUserTimezone($1)");

    // We might also have Date.now() used for setting dates, but we don't want to break ID generation
    // Leave Date.now() logic to business code, only update UI formatting

    if (content !== originalContent) {
        // We altered the content! We need to ensure dateUtils is imported.
        // It should be imported near the top, after the last 'import' statement, or just at the top of the file
        
        let relPath = path.relative(path.dirname(file), path.join(srcDir, 'utils/dateUtils')).replace(/\\/g, '/');
        if (!relPath.startsWith('.')) relPath = './' + relPath;

        if (!content.includes('formatDateOnly') && !content.includes('formatTimeOnly') && !content.includes('formatUserTimezone')) {
            // Should be impossible if we just replaced it, but check anyway
        } else {
             const importStmt = `import { formatDateOnly, formatTimeOnly, formatUserTimezone } from '${relPath}';\n`;
             if (!content.includes(`from '${relPath}'`) && !content.includes('import { formatDateOnly')) {
                 // Insert after first block of imports or at line 1
                 // Quick hack: just prepend if it's not a deeply nested non-module
                 // It's a React frontend, so prepending below the first import is usually fine.
                 const firstImportIndex = content.indexOf('import ');
                 
                 if (firstImportIndex === -1) {
                     content = importStmt + content;
                 } else {
                     const splitIndex = content.indexOf('\n', firstImportIndex) + 1;
                     content = content.slice(0, splitIndex) + importStmt + content.slice(splitIndex);
                 }
             }
        }
        
        fs.writeFileSync(file, content, 'utf8');
        changedFiles++;
        console.log("Updated:", file.replace(srcDir, ''));
    }
});

console.log("Total files updated:", changedFiles);
