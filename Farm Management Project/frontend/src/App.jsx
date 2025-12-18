import { Routes, Route, Navigate } from 'react-router-dom'
import AdminApp from './AdminApp.jsx'
import DriverApp from './DriverApp.jsx'

export default function App() {
  return (
    <>
      <div className="global-backdrop" aria-hidden />
      <Routes>
        <Route path="/driver/*" element={<DriverApp />} />
        <Route path="/orders/*" element={<AdminApp initialTab="Orders" />} />
        <Route path="/drivers/*" element={<AdminApp initialTab="Drivers" />} />
        <Route path="/" element={<AdminApp />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
