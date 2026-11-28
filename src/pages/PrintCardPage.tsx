import { useState } from 'react';
import { CreditCard, Search, User } from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { MemberCardGraphic } from '../components/MemberCardGraphic';
import { formatDateID, getRealtimeMemberStatus } from '../lib/utils';
import { MemberStatusTag } from '../components/StatusBadge';
import { useToast } from '../components/Toast';

export function PrintCardPage() {
  const { members, settings, logActivity } = useGymData();
  const { showToast } = useToast();

  const [queryText, setQueryText] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');

  const filtered = members.filter((m) => {
    const q = queryText.trim().toLowerCase();
    if (!q) return true;
    return (
      m.fullName.toLowerCase().includes(q) ||
      m.memberCode.toLowerCase().includes(q) ||
      m.barcodeToken.toLowerCase().includes(q)
    );
  });

  const activeMember = members.find((m) => m.id === selectedMemberId) || filtered[0] || null;

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="font-display font-bold text-2xl text-[#111111]">Kartu Member & Cetak Kartu</h1>
        <p className="text-sm text-zinc-600 mt-0.5">
          Pratinjau kartu member digital standar ID-1 (85,60 × 53,98 mm), unduh PDF/PNG, atau cetak ulang langsung.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Member Selector List */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-zinc-200 overflow-hidden no-print">
          <div className="p-3.5 border-b border-zinc-200">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Pilih atau cari nama / ID member..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-zinc-300 text-xs focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="max-h-[460px] overflow-y-auto divide-y divide-zinc-100">
            {filtered.length === 0 ? (
              <p className="p-6 text-center text-xs text-zinc-500">Tidak ada member ditemukan.</p>
            ) : (
              filtered.map((m) => {
                const isSelected = activeMember?.id === m.id;
                const rt = getRealtimeMemberStatus(m, settings.expiringThresholdDays);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMemberId(m.id)}
                    className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#111111] text-white' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-zinc-200 shrink-0 flex items-center justify-center">
                      {m.photoUrl ? (
                        <img src={m.photoUrl} alt={m.fullName} className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-4 h-4 text-zinc-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-bold truncate ${isSelected ? 'text-[#D4AF37]' : 'text-[#111111]'}`}>
                        {m.fullName}
                      </p>
                      <p className={`text-[11px] font-mono ${isSelected ? 'text-zinc-300' : 'text-zinc-500'}`}>
                        {m.memberCode} · {m.packageName}
                      </p>
                    </div>
                    {!isSelected && <MemberStatusTag status={rt.status} />}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Card Preview & Print */}
        <div className="xl:col-span-8 bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6">
          {!activeMember ? (
            <div className="py-16 text-center space-y-2 text-zinc-500">
              <CreditCard className="w-10 h-10 mx-auto opacity-40" />
              <p className="text-sm">Belum ada member terdaftar untuk dicetak kartunya.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-200 no-print">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#111111]">{activeMember.fullName}</h2>
                  <p className="text-xs text-zinc-500 font-mono">
                    {activeMember.memberCode} · Aktif {formatDateID(activeMember.startDate)} – {formatDateID(activeMember.endDate)}
                  </p>
                </div>
                <MemberStatusTag
                  status={getRealtimeMemberStatus(activeMember, settings.expiringThresholdDays).status}
                />
              </div>

              <MemberCardGraphic
                member={activeMember}
                settings={settings}
                onReprintLogged={async (m) => {
                  await logActivity('Cetak Ulang Kartu Member', 'member', `Cetak ulang kartu ${m.memberCode}`, m.id);
                  showToast('Cetak Ulang Dicatat', `Kartu member ${m.memberCode} siap dicetak.`);
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
