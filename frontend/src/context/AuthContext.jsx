import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

const AuthContext = createContext(null);

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API =
  import.meta.env.VITE_API_URL ||
  (isLocalHost
    ? 'http://localhost:5000/api'
    : 'https://leetcode-tracker-domx.onrender.com/api');

async function parseJsonSafe(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.length < 180 ? text : `Unexpected server response (${res.status})` };
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const skipNextMeCheck = useRef(false);

  useEffect(() => {
    const loadUser = async () => {
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      if (skipNextMeCheck.current) {
        skipNextMeCheck.current = false;
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(`${API}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await parseJsonSafe(res);
          setUser(data.user);
        } else if (res.status === 401 || res.status === 404) {
          // Token expired, invalid, or user no longer exists
          localStorage.removeItem('token');
          setToken(null);
          setUser(null);
        } else {
          console.error('Unexpected /auth/me status:', res.status);
        }
      } catch (err) {
        console.error('Error fetching current user from', API, err);
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, [token]);

  const handleLogin = async (email, password) => {
    setMessage('');
    try {
      const res = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        setMessage(data.message || 'Login failed. Please check credentials.');
        return false;
      }
      if (!data.token || !data.user) {
        setMessage('Invalid login response from server.');
        return false;
      }
      skipNextMeCheck.current = true;
      localStorage.setItem('token', data.token);
      setToken(data.token);
      setUser(data.user);
      return true;
    } catch (err) {
      setMessage(
        isLocalHost
          ? 'Cannot reach local backend at http://localhost:5000. Make sure you ran "npm start" in the server folder.'
          : 'Server connection failed. Render may be waking up — wait 30 seconds and try again.'
      );
      console.error('Login error contacting', API, err);
      return false;
    }
  };

  const handleRegister = async (name, email, password) => {
    setMessage('');
    try {
      const res = await fetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        setMessage(data.message || 'Registration failed.');
        return false;
      }
      if (!data.token || !data.user) {
        setMessage('Invalid registration response from server.');
        return false;
      }
      skipNextMeCheck.current = true;
      localStorage.setItem('token', data.token);
      setToken(data.token);
      setUser(data.user);
      return true;
    } catch (err) {
      setMessage(
        isLocalHost
          ? 'Cannot reach local backend at http://localhost:5000. Make sure you ran "npm start" in the server folder.'
          : 'Server connection failed. Render may be waking up — wait 30 seconds and try again.'
      );
      console.error('Register error contacting', API, err);
      return false;
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    setMessage('Logged out successfully.');
  };

  const updateProfile = async (leetcodeUsername) => {
    setMessage('');
    try {
      const res = await authFetch('/auth/profile', {
        method: 'POST',
        body: JSON.stringify({ leetcodeUsername }),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data.user);
        return true;
      }
      setMessage(data.message || 'Failed to update profile.');
      return false;
    } catch (err) {
      setMessage('Connection to server failed.');
      console.error(err);
      return false;
    }
  };

  const authFetch = async (endpoint, options = {}) => {
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${API}${endpoint}`, {
      ...options,
      headers,
    });
    return response;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        message,
        setMessage,
        login: handleLogin,
        register: handleRegister,
        logout: handleLogout,
        updateProfile,
        authFetch,
        updateUser: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
