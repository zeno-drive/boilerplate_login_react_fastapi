import React, { useState } from 'react';
import axios from 'axios';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const API = "http://localhost:8000";

function App() {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [isLoginMode, setIsLoginMode] = useState(true);
  
  // State initialized with strings to prevent warnings
  const [authForm, setAuthForm] = useState({ username: '', password: '' });
  const [noteInput, setNoteInput] = useState("");

  // --- 1. DATA FETCHING (Notes) ---
  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['notes', user?.id],
    queryFn: () => axios.get(`${API}/notes?user_id=${user.id}`).then(res => res.data),
    enabled: !!user,
  });

  // --- 2. MUTATIONS ---
  const addNoteMutation = useMutation({
    mutationFn: (content) => axios.post(`${API}/notes?user_id=${user.id}`, { content }),
    onSuccess: () => {
      queryClient.invalidateQueries(['notes', user?.id]);
      setNoteInput("");
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (id) => axios.delete(`${API}/notes/${id}`),
    onSuccess: () => queryClient.invalidateQueries(['notes', user?.id]),
  });

  const authMutation = useMutation({
    mutationFn: (mode) => axios.post(`${API}/${mode}`, authForm),
    onSuccess: (res, mode) => {
      if (mode === 'login') {
        setUser(res.data);
      } else {
        alert("Registered! Now please login.");
        setIsLoginMode(true);
      }
    },
    onError: (err) => alert(err.response?.data?.detail || "Error"),
  });

  if (user) return (
    <div style={{ padding: '2rem', maxWidth: '500px', margin: 'auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h2>Hi, {user.username}</h2>
        <button onClick={() => setUser(null)}>Logout</button>
      </header>
      
      <div style={{ marginTop: '20px' }}>
        <input 
          value={noteInput} 
          onChange={(e) => setNoteInput(e.target.value)} 
          placeholder="Write a note..." 
        />
        <button 
          onClick={() => addNoteMutation.mutate(noteInput)}
          disabled={addNoteMutation.isPending || !noteInput.trim()}
        >
          {addNoteMutation.isPending ? 'Saving...' : 'Add Note'}
        </button>
      </div>

      <ul style={{ marginTop: '20px', padding: 0 }}>
        {isLoading ? <p>Loading notes...</p> : notes.map(note => (
          <li key={note.id} style={{ borderBottom: '1px solid #eee', padding: '10px', display: 'flex', justifyContent: 'space-between' }}>
            {note.content}
            <button onClick={() => deleteNoteMutation.mutate(note.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div style={{ padding: '5rem', textAlign: 'center' }}>
      <h1>{isLoginMode ? "Login" : "Register"}</h1>
      <input 
        value={authForm.username}
        placeholder="Username" 
        onChange={e => setAuthForm({...authForm, username: e.target.value})} 
      /><br/>
      <input 
        value={authForm.password}
        type="password" 
        placeholder="Password" 
        onChange={e => setAuthForm({...authForm, password: e.target.value})} 
      /><br/>
      <button onClick={() => authMutation.mutate(isLoginMode ? 'login' : 'register')}>
        {isLoginMode ? "Login" : "Sign Up"}
      </button>
      <p onClick={() => setIsLoginMode(!isLoginMode)} style={{ cursor: 'pointer', color: 'blue' }}>
        {isLoginMode ? "Create an account" : "Have an account? Login"}
      </p>
    </div>
  );
}

export default App;