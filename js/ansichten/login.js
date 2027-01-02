export const login = ({ t }) => `<form id="f-login" class="login">
  <label for="a-mail">${t('email')}</label><input id="a-mail" type="email" autocomplete="username" autocapitalize="off" required>
  <label for="a-pw">${t('passwort')}</label><input id="a-pw" type="password" autocomplete="current-password" required>
  <p class="sagt f" id="a-sagt" role="status"></p><button class="main">${t('anmelden')}</button>
  <button type="button" class="link" data-a="pwneu">${t('pwVergessen')}</button></form>`;
