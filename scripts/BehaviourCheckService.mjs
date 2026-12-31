// Loads each built page into a DOM, adopts it with the app and asserts what a reader would see.
// Run after a build: `npm test` does both.

import { failureCount } from './behaviour/CheckResultService.mjs';
import { checkHeadScript } from './behaviour/HeadScriptCheckService.mjs';
import { checkHydratedPages } from './behaviour/HydratedPageCheckService.mjs';
import { checkServedDocuments } from './behaviour/ServedDocumentCheckService.mjs';

await checkHydratedPages();
checkServedDocuments();
await checkHeadScript();

const failures = failureCount();
console.log(failures ? `\n${failures} failing` : '\nall checks pass');
process.exit(failures ? 1 : 0);
