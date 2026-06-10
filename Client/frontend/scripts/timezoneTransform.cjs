module.exports = function (fileInfo, api) {
  const j = api.jscodeshift;
  const root = j(fileInfo.source);
  let hasModifications = false;

  const replaceCall = (methodName, replacementName) => {
    // Find calls to .toLocaleDateString() or .toLocaleTimeString() or .toLocaleString()
    root.find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { name: methodName },
        object: {
          type: 'NewExpression',
          callee: { name: 'Date' }
        }
      }
    }).forEach(path => {
      // The argument inside 'new Date(arg)'
      const dateArgs = path.node.callee.object.arguments;

      // Replace the whole call Expression with a call to the new utility function
      j(path).replaceWith(
        j.callExpression(j.identifier(replacementName), dateArgs)
      );
      hasModifications = true;
    });
  };

  replaceCall('toLocaleDateString', 'formatDateOnly');
  replaceCall('toLocaleTimeString', 'formatTimeOnly');
  replaceCall('toLocaleString', 'formatUserTimezone');

  if (hasModifications) {
    // Determine the relative path to dateUtils.js
    const pathObj = require('path');
    const fromPath = pathObj.dirname(fileInfo.path);
    const toPath = pathObj.join(__dirname, '../src/utils/dateUtils');
    let relPath = pathObj.relative(fromPath, toPath).replace(/\\/g, '/');
    if (!relPath.startsWith('.')) relPath = './' + relPath;

    // Add import statement at the top
    const importDecl = j.importDeclaration(
      [
        j.importSpecifier(j.identifier('formatDateOnly')),
        j.importSpecifier(j.identifier('formatTimeOnly')),
        j.importSpecifier(j.identifier('formatUserTimezone')),
      ],
      j.literal(relPath)
    );

    // Insert import after the last import statement or at the top
    const imports = root.find(j.ImportDeclaration);
    if (imports.length > 0) {
      j(imports.at(imports.length - 1).get()).insertAfter(importDecl);
    } else {
      root.get().node.program.body.unshift(importDecl);
    }
  }

  return root.toSource();
};
