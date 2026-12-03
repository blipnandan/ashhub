import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAshhub } from '../store'
import { useToast } from '../ToastContext'
import { getRoleOption, roleOptions } from '../roles'
import type { Role } from '../types'

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  tx: number
  ty: number
  radius: number
  color: string
}

function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const colors = ['#9DA19C', '#C9B27C', '#D9531E']
    let particles: Particle[] = []
    let frame = 0
    let width = 0
    let height = 0
    let pointer: { x: number; y: number } | null = null

    const draw = () => {
      context.clearRect(0, 0, width, height)
      for (const particle of particles) {
        context.beginPath()
        context.fillStyle = particle.color
        context.globalAlpha = 0.7
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
        context.fill()
      }
      context.globalAlpha = 1
    }

    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = bounds.width
      height = bounds.height
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      particles = Array.from({ length: 600 }, (_, index) => {
        const group = Math.floor(index / 200)
        const angle = Math.random() * Math.PI * 2
        const distance = Math.random() * Math.min(width * 0.055, 44)
        return {
          x: width * 0.53 + (Math.random() - 0.5) * 22,
          y: height * 0.53 + (Math.random() - 0.5) * 22,
          vx: Math.cos(angle) * (3 + Math.random() * 9),
          vy: Math.sin(angle) * (3 + Math.random() * 9),
          tx: width * [0.76, 0.68, 0.79][group] + Math.cos(angle) * distance,
          ty: height * [0.34, 0.57, 0.78][group] + Math.sin(angle) * distance,
          radius: 0.7 + Math.random() * 1.5,
          color: colors[group],
        }
      })
      if (reducedMotion) {
        particles.forEach((particle) => {
          particle.x = particle.tx
          particle.y = particle.ty
        })
        draw()
      }
    }

    const animate = () => {
      context.clearRect(0, 0, width, height)
      for (const particle of particles) {
        particle.vx += (particle.tx - particle.x) * 0.0014
        particle.vy += (particle.ty - particle.y) * 0.0014
        particle.vx *= 0.965
        particle.vy *= 0.965
        if (pointer) {
          const dx = particle.x - pointer.x
          const dy = particle.y - pointer.y
          const distance = Math.hypot(dx, dy)
          if (distance > 0 && distance < 95) {
            const force = ((95 - distance) / 95) * 0.22
            particle.vx += (dx / distance) * force
            particle.vy += (dy / distance) * force
          }
        }
        particle.x += particle.vx
        particle.y += particle.vy
        context.beginPath()
        context.fillStyle = particle.color
        context.globalAlpha = 0.7
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
        context.fill()
      }
      context.globalAlpha = 1
      frame = window.requestAnimationFrame(animate)
    }

    const movePointer = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect()
      pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
    }
    const clearPointer = () => { pointer = null }

    resize()
    if (!reducedMotion) frame = window.requestAnimationFrame(animate)
    window.addEventListener('resize', resize)
    canvas.addEventListener('pointermove', movePointer)
    canvas.addEventListener('pointerleave', clearPointer)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('pointermove', movePointer)
      canvas.removeEventListener('pointerleave', clearPointer)
    }
  }, [])

  return <canvas className="particle-field" aria-hidden="true" ref={canvasRef} />
}

export default function Welcome() {
  const navigate = useNavigate()
  const setRole = useAshhub((state) => state.setRole)
  const showToast = useToast()
  const [loginRole, setLoginRole] = useState<Role | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const loginOption = loginRole ? getRoleOption(loginRole) : null

  useEffect(() => {
    if (!loginOption) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLoginRole(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [loginOption])

  const openLogin = (role: Role) => {
    setLoginRole(role)
    setEmail('')
    setPassword('')
    setLoginError('')
  }

  const enter = (role: Role) => {
    setRole(role)
    navigate(getRoleOption(role).home)
  }

  const signIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!loginOption) return
    if (email.trim().toLowerCase() !== loginOption.email || password !== loginOption.password) {
      setLoginError('Email or password is not recognized.')
      return
    }
    enter(loginOption.value)
  }

  const fillDemoCredentials = () => {
    if (!loginOption) return
    setEmail(loginOption.email)
    setPassword(loginOption.password)
    enter(loginOption.value)
  }

  return (
    <main className="welcome-screen">
      <div className="welcome-pattern" aria-hidden="true" />
      <ParticleField />
      <div className="welcome-inner">
        <header className="welcome-top">
          <a className="brand brand-dark" href="#/">ASHHUB</a>
          <span className="data-badge">Local demo dataset</span>
        </header>
        <section className="welcome-copy">
          <p className="eyebrow">Circular materials exchange / traceability</p>
          <h1>Ashhub</h1>
          <p className="welcome-tagline">Move ash and bagasse from source to verified use.</p>
          <div className="role-entry" role="group" aria-label="Choose your workspace">
            {roleOptions.map((item) => (
              <button type="button" className="role-button" key={item.value} onClick={() => openLogin(item.value)}>
                <strong>{item.label}</strong>
                <span>{item.subtitle}</span>
                <i aria-hidden="true">Sign in</i>
              </button>
            ))}
          </div>
        </section>
        <div className="welcome-clusters" aria-hidden="true">
          <span className="cluster-a">Grade A</span>
          <span className="cluster-b">Grade B</span>
          <span className="cluster-c">Grade C</span>
        </div>
        <div className="welcome-footer">
          <button type="button" onClick={() => showToast('Seed records and prices are demo data.')}>Demo data</button>
        </div>
      </div>
      {loginOption && (
        <div className="login-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setLoginRole(null)
        }}>
          <section
            className="login-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-title"
            aria-describedby="login-description"
          >
            <header className="login-card-heading">
              <div>
                <span className="login-kicker">Demo workspace</span>
                <h2 id="login-title">{loginOption.label}</h2>
                <p id="login-description">{loginOption.subtitle}</p>
                <strong>{loginOption.organization}</strong>
              </div>
              <button type="button" className="login-close" onClick={() => setLoginRole(null)}>Cancel</button>
            </header>
            <form className="login-form" onSubmit={signIn}>
              <label>Work Email / ID
                <input
                  type="text"
                  autoComplete="username"
                  autoFocus
                  required
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); setLoginError('') }}
                />
              </label>
              <label>Password
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); setLoginError('') }}
                />
              </label>
              {loginError && <p className="login-error" role="alert">{loginError}</p>}
              <button type="submit" className="login-submit">Sign In</button>
              <button type="button" className="login-demo" onClick={fillDemoCredentials}>Fill Demo Credentials</button>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}
