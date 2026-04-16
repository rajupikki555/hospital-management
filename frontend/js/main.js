const API_URL = 'http://localhost:3000';

function getToken() {
  return localStorage.getItem('token') || sessionStorage.getItem('token');
}

function getUser() {
  const user = localStorage.getItem('user') || sessionStorage.getItem('user');
  return user ? JSON.parse(user) : null;
}

function setToken(token, remember = false) {
  if (remember) {
    localStorage.setItem('token', token);
  } else {
    sessionStorage.setItem('token', token);
  }
}

function setUser(user, remember = false) {
  if (remember) {
    localStorage.setItem('user', JSON.stringify(user));
  } else {
    sessionStorage.setItem('user', JSON.stringify(user));
  }
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('user');
  window.location.href = '../../index.html';
}

function requireRole(role) {
  const user = getUser();
  if (!user || user.role !== role) {
    window.location.href = '../../index.html';
    return false;
  }
  return true;
}

function requireAnyRole(roles) {
  const user = getUser();
  if (!user || !roles.includes(user.role)) {
    window.location.href = '../../index.html';
    return false;
  }
  return true;
}

async function apiCall(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const result = await response.json();

    if (response.status === 401) {
      logout();
      throw new Error('Session expired. Please login again.');
    }

    return result;
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
}

async function login(username, password, remember = false) {
  const result = await apiCall('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });

  if (result.success) {
    setToken(result.token, remember);
    setUser(result.user, remember);
  }

  return result;
}

function showModal(modalId) {
  document.getElementById(modalId).classList.add('active');
}

function hideModal(modalId) {
  document.getElementById(modalId).classList.remove('active');
}

function showAlert(message, type = 'info') {
  const alertDiv = document.createElement('div');
  alertDiv.className = `alert alert-${type}`;
  alertDiv.textContent = message;
  
  document.querySelector('.main-content').insertBefore(alertDiv, document.querySelector('.main-content').firstChild);
  
  setTimeout(() => alertDiv.remove(), 5000);
}

function formatDate(date) {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatDateTime(date) {
  return new Date(date).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

document.addEventListener('DOMContentLoaded', () => {
  const user = getUser();
  if (user) {
    const userNameEl = document.getElementById('userName');
    const userRoleEl = document.querySelector('.user-info .role');
    if (userNameEl) userNameEl.textContent = user.name || user.username;
    if (userRoleEl) userRoleEl.textContent = user.role.charAt(0).toUpperCase() + user.role.slice(1);
  }
});

window.logout = logout;
window.showModal = showModal;
window.hideModal = hideModal;
window.showAlert = showAlert;
window.formatDate = formatDate;
window.formatDateTime = formatDateTime;
window.formatCurrency = formatCurrency;
window.getToken = getToken;
window.getUser = getUser;
window.requireRole = requireRole;
window.requireAnyRole = requireAnyRole;
window.apiCall = apiCall;
window.login = login;