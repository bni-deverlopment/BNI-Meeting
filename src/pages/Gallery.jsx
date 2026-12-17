// ภาพการประชุมทั้งหมด จัดกลุ่มตามการประชุม (ใหม่สุดขึ้นก่อน)
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useHome } from '../lib/auth';
import PhotoModal from '../components/PhotoModal';
import { hm, loadGallery, loadMaster, photoUrl, thaiDate, topicText } from '../lib/data';

export default function Gallery() {
  const home = useHome();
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

  const roomName = (id) => master?.rooms.find((r) => r.id === id)?.name || '';

  return (
    <div className="pg-gallery">
      <div className="wrap">
        <div className="top">
          <div className="brand">
            <Link to={home.to} className="logo-badge"><img src="/logo.png" alt="BNI" /></Link>
            <div className="ttl">
              <h1>ภาพการประชุม</h1>
              <p>ย้อนดูและเพิ่มภาพการประชุมทั้งหมด</p>
            </div>
          </div>
          <Link className="home-link" to={home.to}>← กลับ{home.label}</Link>
        </div>

        {!groups ? (
          <div className="loading">{error || 'กำลังโหลดภาพการประชุม...'}</div>
        ) : groups.length === 0 ? (
          <div className="empty-all">
            ยังไม่มีภาพการประชุม
            <br />
            เพิ่มรูปได้จากหน้า Dashboard หรือปฏิทิน
          </div>
        ) : (
          groups.slice(0, limit).map(({ reservation: r, photos }) => (
            <div key={r.id} className="grp">
              <div className="grp-head">
                <div className="grp-headL">
                  <div className="grp-title">{topicText(r)}</div>
                  <div className="grp-meta">
                    <span className="room">{roomName(r.room_id)}</span>
                    {thaiDate(r.meeting_date, false)} • {hm(r.start_time)} - {hm(r.end_time)} น.
                    {r.booker_name && r.booker_name !== '-' && <> • ผู้จอง: {r.booker_name}</>}
                  </div>
                </div>
                <span className="grp-count">📷 {photos.length} รูป</span>
              </div>
              <div className="grp-photos">
                {photos.map((p) => (
                  <div key={p.id} className="pi">
                    <img src={photoUrl(p, 400)} loading="lazy" onClick={() => setOpen(r)} alt="" />
                  </div>
                ))}
                <label className="add-photo" onClick={() => setOpen(r)}>+ เพิ่มรูป</label>
              </div>
            </div>
          ))
        )}
        {groups && groups.length > limit && (
          <button className="home-link more-btn" onClick={() => setLimit(limit + 20)}>
            แสดงเพิ่ม ({groups.length - limit} การประชุม)
          </button>
        )}
      </div>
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
