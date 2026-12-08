import { supabase } from './supabase.js';

const registerForm = document.querySelector('#register-form');
const loginForm = document.querySelector('#login-form');
const message = document.querySelector('#auth-message');
function showMessage(text, isError = false) {
  if (!message) return;
  message.textContent = text;
  message.style.color = isError ? '#dc2626' : '#15803d';
}

if (registerForm) registerForm.addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(registerForm);
  const button = registerForm.querySelector('button');
  button.disabled = true;
  showMessage('Creating your account...');
  try {
    const { data, error } = await supabase.auth.signUp({
      email: String(form.get('email')).trim(),
      password: form.get('password'),
      options: { data: { full_name: String(form.get('fullName')).trim(), role: form.get('role') } }
    });
    if (error) throw error;
    if (data.session) location.href = 'dashboard.html';
    else showMessage('Account created. Check your email to confirm, then log in.');
  } catch (error) { showMessage(error.message || 'Registration failed.', true); }
  finally { button.disabled = false; }
});

if (loginForm) loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(loginForm);
  const button = loginForm.querySelector('button');
  button.disabled = true;
  showMessage('Signing you in...');
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')).trim(), password: form.get('password')
    });
    if (error) throw error;
    location.href = 'dashboard.html';
  } catch (error) { showMessage(error.message || 'Login failed.', true); }
  finally { button.disabled = false; }
});
