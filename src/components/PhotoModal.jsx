// หน้าต่างรูปการประชุม: ดู / เพิ่ม (ทุกคน) / ลบ (แอดมิน)
import { useEffect, useState } from 'react';
import { deletePhoto, loadPhotos, photoUrl, topicText, uploadPhoto } from '../lib/data';
import { useAuth } from '../lib/auth';

export default function PhotoModal({ reservation, onClose }) {
  const { isAdmin } = useAuth();
  const [photos, setPhotos] = useState(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(null);

  const reload = () =>
    loadPhotos(reservation.id)
      .then(setPhotos)
      .catch((e) => setStatus(e.message));

  useEffect(() => {
    if (reservation) {
      setPhotos(null);
      setStatus('');
      reload();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservation?.id]);

  async function handleFiles(files) {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;
    setBusy(true);
    let failed = 0;
    for (let i = 0; i < list.length; i++) {
      setStatus(`กำลังอัปโหลด ${i}/${list.length}...`);
      try {
        await uploadPhoto(reservation.id, list[i]);
      } catch {
        failed++;
      }
    }
    setStatus(failed ? `อัปโหลดเสร็จ (${failed} รูปไม่สำเร็จ)` : `อัปโหลดสำเร็จ ${list.length} รูป`);
    setBusy(false);
    reload();
  }

  async function remove(p) {
    if (!confirm('ลบรูปนี้?')) return;
    try {
      await deletePhoto(p);
      reload();
    } catch (e) {
      alert(e.message);
    }
  }

  useEffect(() => {
    if (!reservation) return undefined;
    const onKey = (e) => e.key === 'Escape' && (viewing ? setViewing(null) : onClose());
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reservation, viewing, onClose]);

  if (!reservation) return null;
  return (
    <div className="pg-photo">
      <div className="photo-overlay show" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="photo-card">
          <div className="photo-head">
            <h3>รูป: {topicText(reservation)}</h3>
            <button onClick={() => onClose()}>×</button>
          </div>
          <div className="photo-body">
            {photos === null ? (
              <div className="photo-empty">กำลังโหลด...</div>
            ) : photos.length === 0 ? (
              <div className="photo-empty">ยังไม่มีรูป — เพิ่มรูปแรกได้เลย</div>
            ) : (
              <div className="photo-grid">
                {photos.map((p) => (
                  <div key={p.id} className="photo-item">
                    <img src={photoUrl(p, 600)} loading="lazy" onClick={() => setViewing(p)} alt="" />
                    {isAdmin && (
                      <button className="photo-del" title="ลบรูป" onClick={() => remove(p)}>×</button>
                    )}
                  </div>
                ))}
              </div>
            )}
            <label className="photo-upload" style={busy ? { opacity: 0.6, pointerEvents: 'none' } : undefined}>
              <input
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <span>{busy ? 'กำลังอัปโหลด...' : '＋ เพิ่มรูป (ถ่าย/เลือกจากเครื่อง)'}</span>
            </label>
            <div className="photo-status">{status}</div>
          </div>
        </div>
      </div>

      {viewing && (
        <div className="photo-lightbox" onClick={() => setViewing(null)}>
          <img src={photoUrl(viewing, 1600)} alt="" />
        </div>
      )}
    </div>
  );
}
