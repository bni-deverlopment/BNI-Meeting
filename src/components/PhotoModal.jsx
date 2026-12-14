// หน้าต่างรูปการประชุม: ดู / เพิ่ม (ทุกคน) / ลบ (แอดมิน)
import { useEffect, useRef, useState } from 'react';
import { Modal } from './ui';
import { deletePhoto, loadPhotos, photoUrl, topicText, uploadPhoto } from '../lib/data';
import { useAuth } from '../lib/auth';

export default function PhotoModal({ reservation, onClose }) {
  const { isAdmin } = useAuth();
  const [photos, setPhotos] = useState(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(null);
  const fileRef = useRef(null);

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

  return (
    <Modal open={!!reservation} onClose={() => onClose(photos?.length ?? 0)} title={`รูป: ${topicText(reservation)}`} wide>
      {photos === null ? (
        <div className="py-8 text-center text-slate-400">กำลังโหลด...</div>
      ) : photos.length === 0 ? (
        <div className="py-8 text-center text-slate-400">ยังไม่มีรูป — เพิ่มรูปแรกได้เลย</div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p) => (
            <div key={p.id} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-100">
              <img
                src={photoUrl(p, 600)}
                loading="lazy"
                className="h-full w-full cursor-zoom-in object-cover"
                onClick={() => setViewing(p)}
                alt=""
              />
              {isAdmin && (
                <button
                  className="absolute top-1.5 right-1.5 h-7 w-7 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100"
                  title="ลบรูป"
                  onClick={() => remove(p)}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <button className="btn-primary mt-4 w-full" disabled={busy} onClick={() => fileRef.current.click()}>
        ＋ เพิ่มรูป (ถ่าย/เลือกจากเครื่อง)
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      {status && <div className="mt-2 text-center text-sm text-slate-500">{status}</div>}

      {viewing && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4" onClick={() => setViewing(null)}>
          <img src={photoUrl(viewing, 1600)} className="max-h-full max-w-full rounded-lg" alt="" />
        </div>
      )}
    </Modal>
  );
}

