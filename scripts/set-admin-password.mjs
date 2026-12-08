import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configPath = path.join(root, 'site', 'admin-config.js');
const ITERATIONS = 200000;

async function promptPassword() {
  const cliArg = process.argv[2];
  if (cliArg) return cliArg;

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question('Введи новый пароль для админ-панели: ', (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

const password = (await promptPassword()).trim();
if (password.length < 4) {
  console.error('Пароль должен быть не короче 4 символов.');
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString('hex');
const hash = crypto.pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256').toString('hex');

const content = `// Пароль администратора хранится ТОЛЬКО в виде PBKDF2-SHA256 хеша (без открытого пароля в репозитории).
// Чтобы задать или сменить пароль, выполни в папке проекта:
//   npm run set-password
window.ADMIN_AUTH_CONFIG = {
  iterations: ${ITERATIONS},
  salt: "${salt}",
  hash: "${hash}"
};
`;

fs.writeFileSync(configPath, content, 'utf8');
console.log('Готово! Хеш пароля сохранён в site/admin-config.js (сам пароль нигде не записан).');
console.log('Теперь сделай git add site/admin-config.js && git commit -m "chore: update admin password hash" && git push');
