// ภาพการประชุมทั้งหมด จัดกลุ่มตามการประชุม (ใหม่สุดขึ้นก่อน)
import { useEffect, useState } from 'react';
import { ErrorBox, PageHeader, Spinner } from '../components/ui';
import PhotoModal from '../components/PhotoModal';
import { hm, loadGallery, loadMaster, photoUrl, thaiDate, topicText } from '../lib/data';

export default function Gallery() {
  const [master, setMaster] = useState(null);
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const [limit, setLimit] = useState(20);

  const load = () =>
    Promise.all([loadMaster(), loadGallery()])
      .then(([m, g]) => {
        setMaster(m);
        setGroups(g);
      })
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  if (!groups) return error ? <div className="p-6"><ErrorBox>{error}</ErrorBox></div> : <Spinner text="กำลังโหลดภาพการประชุม..." />;
  const roomName = (id) => master.rooms.find((r) => r.id === id)?.name || '';

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <PageHeader title="ภาพการประชุม" sub="ย้อนดูและเพิ่มภาพการประชุมทั้งหมด" />
      {groups.length === 0 && (
        <div className="card py-12 text-center text-slate-500">
          ยังไม่มีภาพการประชุม
          <br />
          เพิ่มรูปได้จากหน้า Dashboard หรือปฏิทิน
        </div>
      )}
      <div className="space-y-4">
        {groups.slice(0, limit).map(({ reservation: r, photos }) => (
          <div key={r.id} className="card">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-navy">{topicText(r)}</div>
                <div className="text-sm text-slate-500">
                  <span className="mr-2 rounded-md bg-navy/10 px-1.5 text-navy">{roomName(r.room_id)}</span>
                  {thaiDate(r.meeting_date, false)} • {hm(r.start_time)} - {hm(r.end_time)} น. • ผู้จอง: {r.booker_name}
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600">📷 {photos.length} รูป</span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {photos.map((p) => (
                <img
                  key={p.id}
                  src={photoUrl(p, 400)}
                  loading="lazy"
                  className="h-32 w-44 flex-none cursor-pointer rounded-xl object-cover"
                  onClick={() => setOpen(r)}
                  alt=""
                />
              ))}
              <button
                className="flex h-32 w-32 flex-none items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-slate-500 hover:border-navy hover:text-navy"
                onClick={() => setOpen(r)}
              >
                + เพิ่มรูป
              </button>
            </div>
          </div>
        ))}
      </div>
      {groups.length > limit && (
        <button className="btn-secondary mx-auto mt-4 flex" onClick={() => setLimit(limit + 20)}>
          แสดงเพิ่ม ({groups.length - limit} การประชุม)
        </button>
      )}
      <PhotoModal
        reservation={open}
        onClose={() => {
          setOpen(null);
          load();
        }}
      />
    </div>
  );
}
