import React from 'react'
import { createRoot } from 'react-dom/client'
import Workspace from '../src/CommunityWorkspace'
import { setSupabaseSession } from '../src/supabaseApi'
import '../src/index.css'

const params = new URLSearchParams(location.search)
const role = params.get('role') || 'student'
const professional = role === 'coach' || role === 'nutritionist'
document.body.classList.toggle('app-theme-light', params.get('theme') === 'light')
setSupabaseSession('x.' + btoa(JSON.stringify({ sub: professional ? 'coach' : 'student' })) + '.x')
createRoot(document.getElementById('root')).render(<div style={{ maxWidth: 860, margin: '0 auto', padding: 14 }}><Workspace
  professional={professional}
  students={[{ id: 'student-1', name: 'Ana Lima' }]}
  ranking={[{ student: { id: 'student-1', name: 'Ana Lima' }, xp: 160, levelName: 'Selo Bronze' }]}
  reward={{ xp: 160, levelName: 'Selo Bronze', nextLevelName: 'Selo Prata', remainingXp: 290, progress: 36 }}
/></div>)
