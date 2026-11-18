import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function getAllFiles(dirPath, arrayOfFiles) {
  const files = fs.readdirSync(dirPath);

  arrayOfFiles = arrayOfFiles || [];

  files.forEach(function(file) {
    const filePath = path.join(dirPath, file);
    if (fs.statSync(filePath).isDirectory()) {
      arrayOfFiles = getAllFiles(filePath, arrayOfFiles);
    } else {
      if (file === 'route.ts') {
        arrayOfFiles.push(filePath);
      }
    }
  });

  return arrayOfFiles;
}

const apiDir = path.join(__dirname, '../app/api');
const routeFiles = getAllFiles(apiDir);

let auditMd = '# Legacy integration Client Audit\n\n';

let refactoredCount = 0;

routeFiles.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  
  const relativePath = file.substring(file.indexOf('app\\api')).replace(/\\/g, '/');
  const isAdminOrWebhook = relativePath.includes('webhook') || relativePath.includes('admin');
  
  auditMd += `### ${relativePath}\n`;
  
  if (content.includes('getServerLegacy integration')) {
    auditMd += `- **Current Client:** getServerLegacy integration() ❌\n`;
    if (isAdminOrWebhook) {
      auditMd += `- **Should Use:** getAdminClient()\n`;
      auditMd += `- **Status:** REFACTORED\n\n`;
      
      // Replace import
      content = content.replace(/import\s+\{\s*getServerLegacy integration(.*?)\}\s+from\s+['"]@\/lib\/database['"]/g, "import { getAdminClient$1} from '@/lib/database'");
      
      // Replace global variable
      content = content.replace(/const\s+database(Admin)?\s*=\s*getServerLegacy integration\(\)/g, "const database$1 = getAdminClient()");
      
    } else {
      auditMd += `- **Should Use:** getAuthenticatedServerClient()\n`;
      auditMd += `- **Status:** REFACTORED\n\n`;
      
      // Replace import
      content = content.replace(/import\s+\{\s*getServerLegacy integration(.*?)\}\s+from\s+['"]@\/lib\/database['"]/g, "import { getAuthenticatedServerClient$1} from '@/lib/database'");
      
      // Remove global variable
      content = content.replace(/const\s+database\s*=\s*getServerLegacy integration\(\)\s*(\n|;)?/g, "");
      
      // Inject inside handlers
      const handlerRegex = /export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\s*\(\s*(req|request)\s*:\s*NextRequest\s*\)\s*\{/g;
      
      content = content.replace(handlerRegex, (match, method, reqParam) => {
        return `${match}
  const { client: database, user: authContext } = await getAuthenticatedServerClient(${reqParam});
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: ${reqParam}.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: '${method}',
    status: 'attempt',
    rlsEnforced: true,
  }));
`;
      });
    }
    
    fs.writeFileSync(file, content, 'utf8');
    refactoredCount++;
  } else {
    auditMd += `- **Status:** NO CHANGES NEEDED\n\n`;
  }
});

fs.writeFileSync(path.join(__dirname, '../LEGACY_INTEGRATION_CLIENT_AUDIT.md'), auditMd, 'utf8');
console.log(`Refactored ${refactoredCount} files and generated LEGACY_INTEGRATION_CLIENT_AUDIT.md`);
