import { useState } from 'react';
import axios from 'axios';

export function useAuth() {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [teacher, setTeacher] = useState(() => {
    const t = localStorage.getItem('teacher');
    return t ? JSON.parse(t) : null;
  });

  const login = async (email, password) => {
    const res = await axios.post('/api/auth/login', { email, password });
    localStorage.setItem('token', res.data.token);
    localStorage.setItem('teacher', JSON.stringify(res.data.teacher));
    setToken(res.data.token);
    setTeacher(res.data.teacher);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('teacher');
    setToken(null);
    setTeacher(null);
  };

  return { token, teacher, login, logout, isLoggedIn: !!token };
}
