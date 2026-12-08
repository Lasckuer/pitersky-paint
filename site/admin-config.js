// Пароль администратора хранится ТОЛЬКО в виде PBKDF2-SHA256 хеша (без открытого пароля в репозитории).
// Чтобы задать или сменить пароль, выполни в папке проекта:
//   npm run set-password
window.ADMIN_AUTH_CONFIG = {
  iterations: 200000,
  salt: "5098a1576f910e4ed5d9610197020c1c",
  hash: "a4590debfb683b77a0eb56df1addb3e242d04e67764a5a32a79c9617e23ee142"
};
