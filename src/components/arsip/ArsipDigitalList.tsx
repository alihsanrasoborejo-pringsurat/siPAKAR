import { useState, useMemo } from 'react';
import {
  ArsipDigital,
  SuratMasuk,
  SuratKeluar,
  SuratKeputusan,
  PkkmDokumen,
  KlasifikasiSurat,
  MadrasahSettings,
  UserProfile,
  GoogleDriveMetadata,
  ArchiveSourceType,
  UnifiedArchiveItem,
} from '../../types';
import { getPkkmKomponenById } from '../../data/pkkmStructure';
import {
  formatFileSize,
  formatDateTimeIndo,
  formatDateIndo,
  exportToCSV,
  exportToExcel,
} from '../../utils/formatters';
import ExportMenuButton from '../common/ExportMenuButton';
import {
  Plus,
  Search,
  Trash2,
  HardDrive,
  Archive,
  ExternalLink,
  Tag,
  MapPin,
  Paperclip,
  Edit,
  Eye,
  FolderOpen,
} from 'lucide-react';

interface ArsipDigitalListProps {
  arsipList: ArsipDigital[];
  suratMasukList: SuratMasuk[];
  suratKeluarList: SuratKeluar[];
  skList: SuratKeputusan[];
  pkkmList: PkkmDokumen[];
  klasifikasiList: KlasifikasiSurat[];
  settings: MadrasahSettings;
  currentUser: UserProfile;
  onAddNew: () => void;
  onEdit: (arsip: ArsipDigital) => void;
  onDelete: (id: string) => void;
  onViewDocument: (arsip: ArsipDigital) => void;
  onEditBerkas?: (arsip: ArsipDigital) => void;
  onViewSourceDocument?: (item: UnifiedArchiveItem) => void;
  onEditSourceItem?: (item: UnifiedArchiveItem) => void;
  onEditSourceBerkas?: (item: UnifiedArchiveItem) => void;
  onNavigateSource?: (tabId: string) => void;
  onOpenLoginModal?: () => void;
}

function hasUploadedFile(fileDoc?: GoogleDriveMetadata): boolean {
  if (!fileDoc) return false;
  if (
    fileDoc.fileName === 'Belum ada berkas terlampir' &&
    fileDoc.fileSize === 0 &&
    !fileDoc.driveUrl &&
    !fileDoc.dataBase64
  ) {
    return false;
  }
  return Boolean(
    fileDoc.fileSize > 0 ||
      (fileDoc.driveUrl && fileDoc.driveUrl.trim() !== '') ||
      fileDoc.dataBase64 ||
      (fileDoc.fileId && fileDoc.fileId.trim() !== '' && fileDoc.fileId !== 'doc-auto')
  );
}

const SOURCE_TABS: { id: 'ALL' | ArchiveSourceType; label: string }[] = [
  { id: 'ALL', label: 'Semua Unggahan' },
  { id: 'arsip', label: 'Arsip Digital' },
  { id: 'surat-masuk', label: 'Surat Masuk' },
  { id: 'surat-keluar', label: 'Surat Keluar' },
  { id: 'surat-keputusan', label: 'Surat Keputusan (SK)' },
  { id: 'pkkm', label: 'PKKRA' },
];

const SOURCE_BADGE_STYLE: Record<ArchiveSourceType, string> = {
  arsip: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'surat-masuk': 'bg-sky-50 text-sky-800 border-sky-200',
  'surat-keluar': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'surat-keputusan': 'bg-amber-50 text-amber-900 border-amber-200',
  pkkm: 'bg-teal-50 text-teal-800 border-teal-200',
};

export default function ArsipDigitalList({
  arsipList,
  suratMasukList,
  suratKeluarList,
  skList,
  pkkmList,
  klasifikasiList,
  settings,
  currentUser,
  onAddNew,
  onEdit,
  onDelete,
  onViewDocument,
  onEditBerkas,
  onViewSourceDocument,
  onEditSourceItem,
  onEditSourceBerkas,
  onNavigateSource,
}: ArsipDigitalListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSumber, setSelectedSumber] = useState<'ALL' | ArchiveSourceType>('ALL');
  const [selectedKategori, setSelectedKategori] = useState<string>('ALL');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');

  const canManage = currentUser.role === 'admin';

  // Aggregate all uploaded documents across all menus with clear classifications
  const unifiedItems = useMemo<UnifiedArchiveItem[]>(() => {
    const klasMap = new Map<string, KlasifikasiSurat>();
    klasifikasiList.forEach((k) => klasMap.set(k.kode, k));

    const items: UnifiedArchiveItem[] = [];

    // 1. Arsip Digital native items
    arsipList.forEach((a) => {
      items.push({
        uid: `arsip:${a.id}`,
        sourceId: a.id,
        sourceType: 'arsip',
        sourceLabel: 'Arsip Digital',
        sourceTab: 'arsip',
        kode: a.kodeArsip,
        judul: a.judulArsip,
        deskripsi: a.deskripsi || '',
        klasifikasiUtama: a.kategori || 'Arsip Umum',
        subKlasifikasi: a.nomorDokumenTerait || undefined,
        tahun: a.tahun || new Date().getFullYear(),
        tanggal: a.createdAt,
        infoTambahan: a.lokasiFisik || '-',
        tags: a.tags || [],
        fileDoc: a.fileDoc,
        createdAt: a.createdAt,
        createdBy: a.createdBy || 'Administrator',
        rawArsip: a,
      });
    });

    // 2. Surat Masuk with uploaded files
    suratMasukList.forEach((s) => {
      if (!hasUploadedFile(s.fileDoc)) return;
      items.push({
        uid: `surat-masuk:${s.id}`,
        sourceId: s.id,
        sourceType: 'surat-masuk',
        sourceLabel: 'Surat Masuk',
        sourceTab: 'surat-masuk',
        kode: `Agenda #${s.nomorAgenda}`,
        judul: s.perihal,
        deskripsi: s.ringkasan || `Surat dari ${s.pengirim}`,
        klasifikasiUtama: s.kategori ? `Surat Masuk · ${s.kategori}` : 'Surat Masuk',
        subKlasifikasi: s.nomorSuratPengirim,
        tahun: s.tahunAgenda || new Date().getFullYear(),
        tanggal: s.tanggalDiterima || s.tanggalSurat,
        infoTambahan: `Dari: ${s.pengirim}`,
        tags: [s.sifat, s.status].filter(Boolean),
        fileDoc: s.fileDoc,
        createdAt: s.createdAt,
        createdBy: s.createdBy || 'Administrator',
        rawSuratMasuk: s,
      });
    });

    // 3. Surat Keluar with uploaded files
    suratKeluarList.forEach((s) => {
      if (!hasUploadedFile(s.fileDoc)) return;
      const klasMatch = klasMap.get(s.kodeKlasifikasi);
      const klasLabel = klasMatch
        ? `${s.kodeKlasifikasi} · ${klasMatch.nama}`
        : s.kodeKlasifikasi
        ? `${s.kodeKlasifikasi} · ${s.kategori || 'Surat Keluar'}`
        : s.kategori || 'Surat Keluar';

      items.push({
        uid: `surat-keluar:${s.id}`,
        sourceId: s.id,
        sourceType: 'surat-keluar',
        sourceLabel: 'Surat Keluar',
        sourceTab: 'surat-keluar',
        kode: s.nomorSuratLengkap,
        judul: s.perihal,
        deskripsi: s.ringkasan || `Tujuan: ${s.tujuanSurat}`,
        klasifikasiUtama: klasLabel,
        subKlasifikasi: s.kategori || undefined,
        tahun: s.tahunSurat || new Date().getFullYear(),
        tanggal: s.tanggalSurat,
        infoTambahan: `Tujuan: ${s.tujuanSurat}`,
        tags: [s.kodeKlasifikasi, s.sifat, s.status].filter(Boolean),
        fileDoc: s.fileDoc,
        createdAt: s.createdAt,
        createdBy: s.createdBy || 'Administrator',
        rawSuratKeluar: s,
      });
    });

    // 4. Surat Keputusan (SK) with uploaded files
    skList.forEach((sk) => {
      if (!hasUploadedFile(sk.fileDoc)) return;
      items.push({
        uid: `surat-keputusan:${sk.id}`,
        sourceId: sk.id,
        sourceType: 'surat-keputusan',
        sourceLabel: 'Surat Keputusan (SK)',
        sourceTab: 'surat-keputusan',
        kode: sk.nomorSK,
        judul: sk.judul,
        deskripsi: sk.tentang || sk.ringkasan || '',
        klasifikasiUtama: 'Surat Keputusan (SK)',
        subKlasifikasi: sk.tahunPelajaran ? `TP ${sk.tahunPelajaran}` : sk.status,
        tahun: sk.tahun || new Date().getFullYear(),
        tanggal: sk.tanggalSK,
        infoTambahan: `Penandatangan: ${sk.penandatangan}`,
        tags: [sk.status, sk.tahunPelajaran ? `TP ${sk.tahunPelajaran}` : ''].filter(Boolean),
        fileDoc: sk.fileDoc,
        createdAt: sk.createdAt,
        createdBy: sk.createdBy || 'Administrator',
        rawSK: sk,
      });
    });

    // 5. PKKRA Documents with uploaded files
    pkkmList.forEach((d) => {
      if (!hasUploadedFile(d.fileDoc)) return;
      const komp = getPkkmKomponenById(d.komponenId);
      const subMenu = komp.subMenus.find((sm) => sm.id === d.subMenuId);
      items.push({
        uid: `pkkm:${d.id}`,
        sourceId: d.id,
        sourceType: 'pkkm',
        sourceLabel: 'PKKRA',
        sourceTab: komp.tabId,
        kode: d.kodeDokumen,
        judul: d.judulDokumen,
        deskripsi: d.keterangan || '',
        klasifikasiUtama: `PKKRA ${komp.nomor}. ${komp.title}`,
        subKlasifikasi: subMenu
          ? `${subMenu.tabLabel}${d.tahunAjaran ? ` · TP ${d.tahunAjaran}` : ''}`
          : d.tahunAjaran
          ? `TP ${d.tahunAjaran}`
          : undefined,
        tahun: d.tahun || new Date().getFullYear(),
        tanggal: d.tanggalDokumen || d.createdAt,
        infoTambahan: `PJ: ${d.penanggungJawab}`,
        tags: [d.statusVerifikasi, d.tahunAjaran ? `TP ${d.tahunAjaran}` : ''].filter(Boolean),
        fileDoc: d.fileDoc,
        createdAt: d.createdAt,
        createdBy: d.createdBy || 'Administrator',
        rawPkkm: d,
      });
    });

    return items.sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }, [arsipList, suratMasukList, suratKeluarList, skList, pkkmList, klasifikasiList]);

  const sourceCounts = useMemo(() => {
    const counts: Record<'ALL' | ArchiveSourceType, number> = {
      ALL: unifiedItems.length,
      arsip: 0,
      'surat-masuk': 0,
      'surat-keluar': 0,
      'surat-keputusan': 0,
      pkkm: 0,
    };
    unifiedItems.forEach((item) => {
      counts[item.sourceType] += 1;
    });
    return counts;
  }, [unifiedItems]);

  // Classification options scoped by active source tab
  const categories = useMemo(() => {
    const scoped =
      selectedSumber === 'ALL'
        ? unifiedItems
        : unifiedItems.filter((item) => item.sourceType === selectedSumber);
    return Array.from(new Set(scoped.map((item) => item.klasifikasiUtama))).sort();
  }, [unifiedItems, selectedSumber]);

  const availableYears = useMemo(() => {
    return Array.from(new Set(unifiedItems.map((item) => item.tahun))).sort((a, b) => b - a);
  }, [unifiedItems]);

  const filteredList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return unifiedItems.filter((item) => {
      const matchSumber = selectedSumber === 'ALL' || item.sourceType === selectedSumber;
      const matchKategori =
        selectedKategori === 'ALL' || item.klasifikasiUtama === selectedKategori;
      const matchYear = selectedYear === 'ALL' || String(item.tahun) === selectedYear;
      const matchSearch =
        !q ||
        item.judul.toLowerCase().includes(q) ||
        item.kode.toLowerCase().includes(q) ||
        item.klasifikasiUtama.toLowerCase().includes(q) ||
        (item.subKlasifikasi || '').toLowerCase().includes(q) ||
        item.deskripsi.toLowerCase().includes(q) ||
        item.infoTambahan.toLowerCase().includes(q) ||
        (item.fileDoc?.fileName || '').toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q));

      return matchSumber && matchKategori && matchYear && matchSearch;
    });
  }, [unifiedItems, selectedSumber, selectedKategori, selectedYear, searchTerm]);

  const handleSelectSumber = (sumber: 'ALL' | ArchiveSourceType) => {
    setSelectedSumber(sumber);
    setSelectedKategori('ALL');
  };

  const handleViewItem = (item: UnifiedArchiveItem) => {
    if (item.sourceType === 'arsip' && item.rawArsip) {
      onViewDocument(item.rawArsip);
    } else if (onViewSourceDocument) {
      onViewSourceDocument(item);
    }
  };

  const handleEditItem = (item: UnifiedArchiveItem) => {
    if (item.sourceType === 'arsip' && item.rawArsip) {
      onEdit(item.rawArsip);
    } else if (onEditSourceItem) {
      onEditSourceItem(item);
    }
  };

  const handleEditBerkasItem = (item: UnifiedArchiveItem) => {
    if (item.sourceType === 'arsip' && item.rawArsip && onEditBerkas) {
      onEditBerkas(item.rawArsip);
    } else if (onEditSourceBerkas) {
      onEditSourceBerkas(item);
    }
  };

  const getExportData = () => {
    const headers = [
      'Kode / Nomor Dokumen',
      'Sumber Menu',
      'Klasifikasi',
      'Sub-Klasifikasi',
      'Judul Dokumen',
      'Tahun',
      'Tanggal',
      'Nama Berkas',
      'Ukuran File',
      'Tipe File',
      'Lokasi / Pihak Terkait',
      'Tautan Google Drive',
      'Diupload Oleh',
    ];

    const rows = filteredList.map((item) => [
      item.kode || '-',
      item.sourceLabel,
      item.klasifikasiUtama,
      item.subKlasifikasi || '-',
      item.judul || '-',
      item.tahun || '-',
      item.tanggal ? formatDateIndo(item.tanggal) : '-',
      item.fileDoc?.fileName || '-',
      formatFileSize(item.fileDoc?.fileSize || 0),
      item.fileDoc?.fileType || '-',
      item.infoTambahan || '-',
      item.fileDoc?.driveUrl || item.fileDoc?.fileId || '-',
      item.createdBy || '-',
    ]);

    const baseFilename = `Katalog_Arsip_Digital_${settings.namaMadrasah.replace(/\s+/g, '_')}`;
    return { headers, rows, baseFilename };
  };

  const handleExportCSV = () => {
    const { baseFilename, headers, rows } = getExportData();
    exportToCSV(baseFilename, headers, rows);
  };

  const handleExportExcel = () => {
    const { baseFilename, headers, rows } = getExportData();
    exportToExcel({
      filename: baseFilename,
      sheetName: 'Arsip Digital',
      title: `KATALOG ARSIP DIGITAL TERPUSAT - ${settings.namaMadrasah.toUpperCase()}`,
      subtitle: `${settings.alamat} · NSRA: ${settings.nsm} · NPSN: ${settings.npsn}`,
      metaLines: [
        `Sumber: ${SOURCE_TABS.find((t) => t.id === selectedSumber)?.label || 'Semua'} · Klasifikasi: ${
          selectedKategori === 'ALL' ? 'Semua' : selectedKategori
        } · Total: ${filteredList.length} dokumen`,
        `Diekspor pada: ${formatDateTimeIndo(new Date().toISOString())}`,
      ],
      headers,
      rows,
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Arsip Digital Madrasah
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Repositori terpusat seluruh berkas yang diunggah dari Arsip Digital, Surat Masuk, Surat Keluar, SK, dan PKKRA beserta klasifikasinya.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportMenuButton
            onExportExcel={handleExportExcel}
            onExportCSV={handleExportCSV}
            recordCount={filteredList.length}
            label="Ekspor Katalog"
          />
          {canManage && (
            <button
              onClick={onAddNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:from-amber-300 hover:to-amber-400 border border-amber-400/80 rounded-lg shadow-md transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Unggah Arsip Baru
            </button>
          )}
        </div>
      </div>

      {/* Classification Source Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="border-b border-slate-200 bg-slate-50/80 px-3 pt-2.5">
          <div className="flex items-center gap-1 overflow-x-auto pb-0 preview-scrollbar">
            {SOURCE_TABS.map((tab) => {
              const isActive = selectedSumber === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectSumber(tab.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-white text-emerald-950 border-emerald-700 shadow-2xs'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-400">
                    ({sourceCounts[tab.id]})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter and Search */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3.5 bg-white">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari judul dokumen, klasifikasi, nomor surat, nama file, tag..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-slate-50/50"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={selectedKategori}
              onChange={(e) => setSelectedKategori(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white text-slate-700"
            >
              <option value="ALL">Semua Klasifikasi ({categories.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white text-slate-700"
            >
              <option value="ALL">Semua Tahun</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  Tahun {yr}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs border-t-2 border-t-amber-500">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-[#023126] border-b border-amber-500/30 text-amber-200 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4 w-44 text-amber-300">Kode &amp; Sumber</th>
                <th className="py-3 px-4 text-amber-200">Judul Dokumen &amp; Deskripsi</th>
                <th className="py-3 px-4 w-52 text-amber-200">Klasifikasi</th>
                <th className="py-3 px-4 w-36 text-amber-200">Berkas</th>
                <th className="py-3 px-4 w-44 text-amber-200">Lokasi / Keterangan</th>
                <th className="py-3 px-4 w-48 text-right text-amber-200">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredList.length > 0 ? (
                filteredList.map((item) => {
                  const hasFile = hasUploadedFile(item.fileDoc);
                  return (
                    <tr key={item.uid} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 align-top">
                        <span className="font-mono font-bold text-emerald-900 break-words">
                          {item.kode}
                        </span>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-block px-1.5 py-0.5 text-[10px] font-semibold border rounded ${
                              SOURCE_BADGE_STYLE[item.sourceType]
                            }`}
                          >
                            {item.sourceLabel}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {item.tahun}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <p className="font-semibold text-slate-900">{item.judul}</p>
                        {item.deskripsi && (
                          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {item.deskripsi}
                          </p>
                        )}
                        {item.fileDoc?.fileName && hasFile && (
                          <p className="text-[11px] text-emerald-800/80 truncate max-w-md mt-0.5 font-medium">
                            {item.fileDoc.fileName}
                          </p>
                        )}
                        {item.tags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 mt-1 text-[10px] text-slate-500">
                            <Tag className="w-3 h-3 text-slate-400" />
                            {item.tags.map((tag, idx) => (
                              <span key={idx}>#{tag}</span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <span className="font-semibold text-slate-800 block">
                          {item.klasifikasiUtama}
                        </span>
                        {item.subKlasifikasi && (
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            {item.subKlasifikasi}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top">
                        {item.fileDoc && hasFile ? (
                          <button
                            type="button"
                            onClick={() =>
                              canManage ? handleEditBerkasItem(item) : handleViewItem(item)
                            }
                            title={
                              canManage
                                ? `Berkas: ${item.fileDoc.fileName} (Klik untuk edit/ganti berkas)`
                                : item.fileDoc.fileName
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-amber-100 hover:text-amber-950 hover:border-amber-300 transition-colors cursor-pointer"
                          >
                            <HardDrive className="w-3 h-3 text-emerald-700" />
                            <span className="font-mono">
                              {item.fileDoc.fileSize > 0
                                ? formatFileSize(item.fileDoc.fileSize)
                                : 'Tautan'}
                            </span>
                          </button>
                        ) : canManage ? (
                          <button
                            type="button"
                            onClick={() => handleEditBerkasItem(item)}
                            className="text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded cursor-pointer"
                          >
                            + Unggah Berkas
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Kosong</span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-slate-600">
                        <span className="flex items-start gap-1 text-[11px]">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                          <span>{item.infoTambahan || '-'}</span>
                        </span>
                        {item.tanggal && (
                          <span className="block text-[10px] text-slate-400 mt-0.5 pl-4">
                            {formatDateIndo(item.tanggal)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleViewItem(item)}
                            title="Pratinjau Dokumen"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3" /> Lihat
                          </button>
                          {item.fileDoc?.driveUrl && (
                            <a
                              href={item.fileDoc.driveUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Buka di Google Drive"
                              className="p-1.5 text-slate-500 hover:text-slate-800 rounded transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {item.sourceType !== 'arsip' && onNavigateSource && (
                            <button
                              type="button"
                              onClick={() => onNavigateSource(item.sourceTab)}
                              title={`Buka di menu ${item.sourceLabel}`}
                              className="p-1.5 text-slate-500 hover:text-emerald-800 hover:bg-emerald-50 rounded transition-colors cursor-pointer"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleEditItem(item)}
                                title="Edit Data Dokumen"
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded transition-colors cursor-pointer"
                              >
                                <Edit className="w-3 h-3 text-emerald-700" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEditBerkasItem(item)}
                                title="Ganti / Hapus Berkas Lampiran"
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded transition-colors cursor-pointer"
                              >
                                <Paperclip className="w-3 h-3" /> Berkas
                              </button>
                              {item.sourceType === 'arsip' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm(`Hapus arsip "${item.judul}"?`)) {
                                      onDelete(item.sourceId);
                                    }
                                  }}
                                  title="Hapus Arsip"
                                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <Archive className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-slate-700">Tidak ada arsip digital</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Belum ada dokumen terunggah yang sesuai dengan filter atau pencarian.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
