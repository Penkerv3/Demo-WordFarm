// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] AuthPixelModal.jsx — Đăng Ký & Đăng Nhập 100% Pixel
// Kết nối trực tiếp POST /api/auth/register & POST /api/auth/login (Môn 3 BackEnd).
// ============================================================================
import React, { useState } from 'react';
import { wordFarmApi } from '../services/wordFarmApi';
import { soundFx } from '../game/soundFx';

export default function AuthPixelModal({ onSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    soundFx.keyClick();
    try {
      const snap = mode === 'login'
        ? await wordFarmApi.login(username, password)
        : await wordFarmApi.register(username, password, confirmPassword);
      soundFx.harvest();
      onSuccess(snap);
    } catch (err) {
      soundFx.hurt();
      setError(err.message || 'Có lỗi xảy ra, vui lòng kiểm tra lại!');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" style={{ background: 'url(/assets/CaveRef/cave_entrance_forest.png) center / cover no-repeat' }}>
      <div className="pixel-panel" style={{ width: 'min(27rem, 92vw)', padding: '1.3rem 1.5rem', textAlign: 'center' }}>
        {/* Ruy-băng tiêu đề pixel */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.6rem', marginBottom: '0.7rem' }}>
          <img src="/assets/Hero2D/Farmer 2/Farmer/rotations/south-east.png" alt="Hero" style={{ width: '3rem', height: '3rem' }} />
          <div>
            <h1 style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '1.2rem', color: '#4b2d18' }}>WORD FARM PIXEL 2D</h1>
            <div style={{ fontSize: '1rem', color: 'var(--ink-soft)' }}>Nông Trại Stardew • Chiến Đấu Học 100 Từ Vựng</div>
          </div>
        </div>

        {/* 2 Tab Chuyển đổi Đăng Nhập / Đăng Ký 100% Pixel */}
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginBottom: '0.85rem' }}>
          <button type="button" className={`px-btn ${mode === 'login' ? 'px-btn--gold' : 'px-btn--wood'}`} onClick={() => { setMode('login'); setError(''); }}>
            ĐĂNG NHẬP
          </button>
          <button type="button" className={`px-btn ${mode === 'register' ? 'px-btn--gold' : 'px-btn--wood'}`} onClick={() => { setMode('register'); setError(''); }}>
            ĐĂNG KÝ MỚI
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', textAlign: 'left' }}>
          <label style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>
            TÊN TÀI KHOẢN (3–20 ký tự)
            <input className="px-input" value={username} onChange={e => setUsername(e.target.value)} placeholder="VD: trinh_pixel" autoFocus />
          </label>
          <label style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>
            MẬT KHẨU (tối thiểu 8 ký tự)
            <input className="px-input" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
          </label>
          {mode === 'register' && (
            <label style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>
              XÁC NHẬN MẬT KHẨU
              <input className="px-input" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••" />
            </label>
          )}

          {error && (
            <div style={{ background: '#ffd6d6', border: '0.15rem solid #d64242', color: '#8f1b1b', padding: '0.4rem 0.6rem', fontSize: '1.05rem' }}>
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} className="px-btn" style={{ marginTop: '0.3rem', padding: '0.6rem' }}>
            {busy ? 'ĐANG KẾT NỐI...' : (mode === 'login' ? 'VÀO NÔNG TRẠI [ENTER]' : 'TẠO TÀI KHOẢN (NÔNG DÂN)')}
          </button>
        </form>
      </div>
    </div>
  );
}
