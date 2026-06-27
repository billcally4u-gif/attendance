import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import TabletApp from './pages/tablet/TabletApp';
import Login from './pages/admin/Login';
import Dashboard from './pages/admin/Dashboard';
import StudentManager from './pages/admin/StudentManager';
import PeriodCheck from './pages/period/PeriodCheck';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/"          element={<TabletApp />} />
      <Route path="/login"     element={<Login />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/students"  element={<StudentManager />} />
      <Route path="/period"    element={<PeriodCheck />} />
    </Routes>
  </BrowserRouter>
);
