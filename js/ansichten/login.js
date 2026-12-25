import { esc } from './teile.js';

// Angemeldet, aber der Admin hat das Konto noch keinem Haushalt zugeordnet
export const nichtFrei = ({ t, konto }) => `<div class="login"><h2>${t('nichtFrei')}</h2><p class="hilf">${t('nichtFreiHilf')}</p><p class="hilf">${esc(konto.email)}</p>
  <button class="main sec" data-a="abmelden">${t('abmelden')}</button></div>`;
export const login = ({ t }) => `<form id="f-login" class="login">
  <label for="a-mail">${t('email')}</label><input id="a-mail" type="email" autocomplete="username" autocapitalize="off" required>
  <label for="a-pw">${t('passwort')}</label><input id="a-pw" type="password" autocomplete="current-password" required>
  <p class="sagt f" id="a-sagt" role="status"></p><button class="main" style="margin-top:4px">${t('anmelden')}</button>
  <button type="button" class="link" style="margin-top:8px" data-a="pwneu">${t('pwVergessen')}</button></form>`;
