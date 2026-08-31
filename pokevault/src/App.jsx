import { Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout'
import PausedLogin from './components/PausedLogin'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Dashboard from './pages/Dashboard'
import Search from './pages/Search'
import Binders from './pages/Binders'
import BinderDetail from './pages/BinderDetail'
import RipOrSkip from './pages/RipOrSkip'
import Watchlist from './pages/Watchlist'
import SharedBinder from './pages/SharedBinder'
import NotFound from './pages/NotFound'

function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Landing />} />
      {/* Account login is paused: both of these sign in as betatester and go
          to the vault, and fall back to the real form if the server is not in
          demo mode. */}
      <Route
        path="/login"
        element={
          <PausedLogin>
            <Login />
          </PausedLogin>
        }
      />
      <Route
        path="/signup"
        element={
          <PausedLogin>
            <Signup />
          </PausedLogin>
        }
      />
      <Route path="/shared/:shareId" element={<SharedBinder />} />

      {/* Authenticated app */}
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/search" element={<Search />} />
        <Route path="/binders" element={<Binders />} />
        <Route path="/binders/:id" element={<BinderDetail />} />
        <Route path="/rip-or-skip" element={<RipOrSkip />} />
        <Route path="/watchlist" element={<Watchlist />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default App
