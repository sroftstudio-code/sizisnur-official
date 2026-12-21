/* SiZisNur — prototype interaktif Vanilla JavaScript. SEMUA DATA SIMULASI. */
(function(){'use strict';
const memoryStore=()=>{const map=new Map();return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}};
const localStorage=(()=>{try{window.localStorage.setItem('__sizisnur_test','1');window.localStorage.removeItem('__sizisnur_test');return window.localStorage}catch{return memoryStore()}})();
const sessionStorage=(()=>{try{return window.sessionStorage}catch{return memoryStore()}})();
const DBKEY='sizisnur_demo_database_v5', SESSIONKEY='sizisnur_demo_session_v5', THEMEKEY='sizisnur_theme';
// V3 starts with an isolated demo database. Keep only legacy theme preference and QR prefix compatibility.
const LEGACY_PREFIX=String.fromCharCode(97,122,105,115), LEGACY_THEMEKEY=LEGACY_PREFIX+'_theme';
const LEGACY_QR_PREFIX=LEGACY_PREFIX.toUpperCase()+'|';
try { if(!localStorage.getItem(THEMEKEY)&&localStorage.getItem(LEGACY_THEMEKEY))localStorage.setItem(THEMEKEY,localStorage.getItem(LEGACY_THEMEKEY)); } catch(_){}
const ROLES=['Admin','Muzakki','Operator','Amil','Bendahara','Relawan','Pengurus'];
const WORKBOOK_BASELINE={
 period:'Ramadan 1447 H / 2026 M',
 operators:[
  {name:'ARIS',jiwa:440,money:22212000,blankos:138},
  {name:'HAFIZ',jiwa:644,money:39389000,blankos:199},
  {name:'AZIZ',jiwa:994,money:61129000,blankos:307},
  {name:'ZAKI',jiwa:1036,money:52510500,blankos:336}
 ],
 receipts:{jiwa:3114,money:175240500,fitrah:140342500,maal:7395000,profession:1375000,fidyah:7945000,kafarat:0,infaq:18183000,riceZakat:1882.6,riceInfaq:71.5,riceTotal:1954.1,blankos:980},
 mustahik:{total:129,fakir:21,miskin:103,cukupLayak:0,mualaf:5,formulaRecalc:{fakir:21,miskin:102,cukupLayak:1,mualaf:5,mismatchRow:16}},
 deposits:{rows:55,blankos:980,money:175240500,rice:1953.5,riceDiff:0.6},
 distribution:{
  stage1:{money:71900000,moneyPool:73451500,moneyBalance:1551500,ricePackages:274,riceKg:685,riceManualPool:388,riceManualBalance:114},
  stage2:{moneyBase:76350000,moneyBalance:37500,moneyTotal:76387500,riceBasePackages:466,riceBalancePackages:13.04,riceTotalPackages:479.04,riceTotalKg:1197.6},
  totalMoney:148287500,totalRicePackages:753.04,totalRiceKg:1882.6,finalMoneyBalance:9744500,packageKg:2.5
 },
 divisions:['Pencatatan & Penerimaan','Penimbangan, Pengemasan & Penyimpanan Beras','Registrasi, Pendataan & Pengamplopan Uang','Distribusi & Logistik'],
 issues:[
  'Selisih beras 0,6 kg antara rekap Summary2 (1.954,1 kg) dan BENDAHARA (1.953,5 kg); jangan dikoreksi otomatis.',
  'Formula skor status pernikahan pada baris data pertama berbeda: menikah 50/tidak menikah 25, sedangkan pola baris berikutnya menikah 25/tidak menikah 50.',
  'Kategori penghasilan 4–5 JUTA tersedia sebagai input, tetapi tidak memiliki cabang skor khusus pada formula; hasil default 0.',
  'Skor tanggungan 100 diberikan hanya jika sel berisi teks 4 ATAU LEBIH; angka 4 biasa mengikuti default formula 0.',
  'LIST MUSTAHIK row 16 menyimpan final status MISKIN, tetapi formula R jika dihitung ulang menghasilkan CUKUP LAYAK (Q=MUALAF dan P=FAKIR). Hitung ulang formula menghasilkan 21 Fakir, 102 Miskin, 1 Cukup Layak, 5 Mualaf; rekap Summary1 masih memakai 21/103/5.',
  'Saldo tahap kedua Rp37.500 dan 13,04 paket dimasukkan ke total Miskin pada rekap; metode pembagian individual belum dijelaskan.',
  'PEMBAGIAN TOTAL!P43 berisi angka manual 388 dan P49 menunjukkan saldo 114, sedangkan P47=274 dan V43=479,04; hanya 274 + 479,04 yang cocok dengan total rekap 753,04 paket. Makna P43/P49 perlu dikonfirmasi.',
  'Label kolom BERAS (Kg) pada Summary1 menampilkan 753,04 paket; konversi yang benar 753,04 × 2,5 kg = 1.882,6 kg.',
  'FORM SURVEY R1 memuat No. HP dan AWAL MUALAF, tetapi padanan kolomnya tidak ditemukan pada master LIST MUSTAHIK 2026.',
  'Kode status BENDAHARA AL dan FZ sama-sama muncul, sedangkan daftar validasi yang ditemukan hanya menjelaskan FZ.',
  'Terdapat 7 formula #REF!, satu tautan eksternal ke workbook lama, serta tanggal yang bercampur antara teks dan nilai tanggal.',
  'Template TANDA TERIMA FORM ZAKAT, TT ZAKAT/BERAS BENDAHARA, TANDA TERIMA AMIL, dan TANDA TERIMA BERAS INFAK belum menjadi formulir cetak interaktif terpisah di V3; FORM ANAK YATIM masih template kosong; FLOW 1/2 berupa gambar/shape.'
 ]
};
const PAGES={dashboard:['Ringkasan','◫','Semua'],tenant:['Profil Lembaga','⌂',['Admin','Pengurus']],users:['Akun & Peran','♙',['Admin']],periods:['Periode Zakat','▦',['Admin']],settings:['Tarif & Rumus','⚙',['Admin']],schedule:['Pelacakan Shift Amil','◷',['Admin','Amil','Pengurus']],muzakki:['Data Muzakki','♧',['Admin','Amil','Operator']],transactions:['Penerimaan Zakat','▤',['Amil','Operator','Bendahara']],deposits:['Bendahara & Setoran','▣',['Bendahara','Admin']],mustahik:['Mustahik & Survei','♧',['Admin']],allocation:['Alokasi & Persetujuan','▥',['Admin','Pengurus']],distribution:['Penyaluran Zakat','⇥',['Admin']],reports:['Laporan & Statistik','▧',['Admin','Pengurus','Bendahara']],workbook:['Acuan Workbook 1447H','▤','Semua'],notifications:['Notifikasi','✉',['Admin']],audit:['Audit & Arsip','🗁',['Admin','Pengurus','Bendahara']],help:['Panduan Demo','?','Semua']};
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rup=n=>'Rp '+Math.round(Number(n||0)).toLocaleString('id-ID');
const kg=n=>Number(n||0).toLocaleString('id-ID',{maximumFractionDigits:2})+' kg';
const prettyDate=s=>{if(!s)return '—';const d=new Date(s);return isNaN(d)?e(s):d.toLocaleString('id-ID',{day:'2-digit',month:'short',year:'numeric',...(String(s).includes('T')?{hour:'2-digit',minute:'2-digit'}:{})});};
const today=()=>new Date().toISOString().slice(0,10), now=()=>new Date().toISOString();
const id=p=>p+'-'+(window.crypto?.randomUUID?window.crypto.randomUUID().slice(0,8).toUpperCase():Math.random().toString(36).slice(2,10).toUpperCase());
const getForm=f=>{const data=Object.fromEntries(new FormData(f).entries());f.querySelectorAll?.('[data-format=\"idr\"][name]').forEach(input=>{if(Object.prototype.hasOwnProperty.call(data,input.name))data[input.name]=String(data[input.name]??'').replace(/\D/g,'')});return data};
const num=x=>Number(x)||0;
const sum=(arr,key)=>arr.reduce((s,o)=>s+num(typeof key==='function'?key(o):o[key]),0);
const safeJSON=(x,def)=>{try{return JSON.parse(x)||def}catch{return def}};
const DEMO_CAVEAT='SIMULASI PROTOTYPE V5 — tidak terhubung server, rekening, email, perangkat e-KTP, maupun database produksi. Jangan masukkan data pribadi asli.';
const SEED_WORKSPACE_COLLECTIONS = Object.freeze([
 'applications', 'periods', 'transactions', 'deposits', 'allocations', 'distributions',
 'schedule', 'notifications', 'notificationCampaigns', 'audit', 'batches', 'shiftSessions', 'corrections',
 'journalEntries', 'syncQueue', 'periodReports', 'supportTickets', 'publicIntakeLinks',
 'authOtpChallenges',
]);
function clearSeedWorkspace(data){
 // Keep tenant setup and master identities, but start every operational workspace empty.
 for(const key of SEED_WORKSPACE_COLLECTIONS) data[key]=[];
 const retainedPersonIds=new Set([
  ...(data.muzakki||[]).map(item=>item.personId),
  ...(data.mustahiks||[]).map(item=>item.personId),
  ...(data.users||[]).filter(item=>item.role==='Muzakki').map(item=>item.personId),
 ].filter(Boolean));
 data.persons=(data.persons||[]).filter(item=>retainedPersonIds.has(item.id));
 return data;
}
function seedMultiTenant(){const data={
 version:5, seedRevision:3,
 tenants:[{id:'TN-ANNUR',publicCode:'MAN-06426',name:'Masjid An-Nur Villa Pesona Asri & Marbella 2',address:'Villa Pesona Asri / Marbella 2, Kelurahan Belian, Kecamatan Batam Kota, Kota Batam, Kepulauan Riau 29465 (sekitar area Jalan Pesona Asri / Jl. Tengku Sulung, dekat simpang Perumahan Marbella Residence)',daerah:'Perumahan VPA - Marbella 2',kelurahan:'',kecamatan:'',city:'Batam',province:'Kepulauan Riau',postalCode:'',latitude:'',longitude:'',gallery:[],phone:'0778000000',email:'demo@annur.invalid',rt:'RT 01–06',status:'aktif',publicPortalEnabled:true},{id:'TN-ALHIKMAH',publicCode:'AH-6482',name:'Masjid Al-Hikmah',address:'Kompleks Buana Citra (alamat contoh; lengkapi nomor jalan dan patokan di menu Kelola Lembaga)',daerah:'Kompleks Buana Citra',kelurahan:'',kecamatan:'',city:'Batam',province:'Kepulauan Riau',postalCode:'',latitude:'',longitude:'',gallery:[],phone:'0000-000000 (contoh)',email:'demo@alhikmah.invalid',rt:'RT 01–02',status:'aktif',publicPortalEnabled:true}],
 applications:[{id:'APP-01',name:'Masjid Al-Falah',contact:'Koordinator Pengajuan Demo',email:'pengajuan@alfalah.demo.invalid',address:'Batam, Kepulauan Riau (alamat simulasi)',status:'menunggu',createdAt:'2026-11-14',note:'Pengajuan contoh yang menunggu tinjauan Admin SiZisNur.'}],
 users:[{id:'US-ADM',tenantId:'TN-ANNUR',name:'Admin Lembaga An-Nur',role:'Admin',email:'admin.annur@sizisnur.test',phone:'081200001101',emailVerifiedAt:null,phoneVerifiedAt:null,active:true},{id:'US-PGR',tenantId:'TN-ANNUR',name:'Pengurus An-Nur',role:'Pengurus',email:'pengurus.annur@sizisnur.test',phone:'081200001102',emailVerifiedAt:null,phoneVerifiedAt:null,active:true},{id:'US-PTG',tenantId:'TN-ANNUR',name:'Admin Pendataan',role:'Admin',email:'admin.data@sizisnur.test',phone:'081200001103',emailVerifiedAt:null,phoneVerifiedAt:null,active:true},{id:'US-AML',tenantId:'TN-ANNUR',name:'Amil Konter Administrasi',role:'Amil',email:'amil01@sizisnur.test',phone:'081200001104',emailVerifiedAt:null,phoneVerifiedAt:null,active:true},{id:'US-AML2',tenantId:'TN-ANNUR',name:'Amil Konter Lapangan',role:'Amil',email:'amil02@sizisnur.test',phone:'081200001105',emailVerifiedAt:null,phoneVerifiedAt:null,active:true},{id:'US-OPR',tenantId:'TN-ANNUR',name:'Operator Penerimaan',role:'Operator',email:'operator@sizisnur.test',phone:'081200001106',emailVerifiedAt:null,phoneVerifiedAt:null,active:true},{id:'US-BEN',tenantId:'TN-ANNUR',name:'Bendahara Lembaga',role:'Bendahara',email:'bendahara@sizisnur.test',phone:'081200001107',emailVerifiedAt:null,phoneVerifiedAt:null,active:true},{id:'US-REL',tenantId:'TN-ANNUR',name:'Relawan Distribusi',role:'Relawan',email:'relawan@sizisnur.test',phone:'081200001108',emailVerifiedAt:null,phoneVerifiedAt:null,active:true},{id:'US-T2',tenantId:'TN-ALHIKMAH',name:'Admin Lembaga Al-Hikmah',role:'Admin',email:'admin.alhikmah@sizisnur.test',phone:'081200001109',emailVerifiedAt:null,phoneVerifiedAt:null,active:true},{id:'US-MZK',tenantId:'TN-ANNUR',name:'Muzakki Pertama',role:'Muzakki',email:'muzakki01@sizisnur.test',phone:'081200000101',emailVerifiedAt:null,phoneVerifiedAt:null,active:true,personId:'PS-01',accountId:'ACC-MZK-01'}],
 platformAdmins:[{id:'PA-SIZISNUR-ROOT',name:'Admin SiZisNur',role:'Admin SiZisNur',email:'root@sizisnur.demo',scope:'platform',active:true,createdAt:'2026-11-14T00:00:00.000Z',note:'Akun demonstrasi terpisah dari seluruh pengguna lembaga.'}],
 platformAudit:[],
 platformSettings:{platformName:'SiZisNur',supportEmail:'support@sizisnur.demo',publicRegistrationOpen:true,maintenanceMode:false,maintenanceMessage:'SiZisNur sedang menjalani pemeliharaan terjadwal. Silakan coba kembali nanti.',publicNotice:'',defaultTenantStatus:'aktif',updatedAt:null,updatedBy:null},
 periods:[{id:'PR-1447',tenantId:'TN-ANNUR',name:'Ramadan 1447 H / 2026 M (Acuan Workbook)',isRamadan:true,status:'aktif',openedAt:'2026-03-05',closedAt:null},{id:'PR-1448',tenantId:'TN-ANNUR',name:'Ramadan 1448 H / 2027 M (Perencanaan Demo)',isRamadan:true,status:'draf',openedAt:null,closedAt:null},{id:'PR-T2',tenantId:'TN-ALHIKMAH',name:'Ramadan 1448 H (Demo Lembaga B)',isRamadan:true,status:'aktif',openedAt:'2026-10-01',closedAt:null}],
 rules:[{tenantId:'TN-ANNUR',moneyRate:45000,riceRate:2.5,rounding:50000,weights:{fakir:50,miskin:35,mualaf:15},scoreThreshold:null,source:'...'},{tenantId:'TN-ALHIKMAH',moneyRate:50000,riceRate:2.5,rounding:50000,weights:{fakir:50,miskin:40,mualaf:10},scoreThreshold:null,source:'DATA FIKTIF'}],ruleHistory:[],
 persons:[{id:'PS-01',tenantId:'TN-ANNUR',name:'Muzakki Pertama',phone:'081200000101',email:'muzakki01@sizisnur.test',address:'VPA RT 01, Batam (alamat sintetis)'},{id:'PS-02',tenantId:'TN-ANNUR',name:'Muzakki Kedua',phone:'081200000102',email:'muzakki02@sizisnur.test',address:'VPA RT 02, Batam (alamat sintetis)'},{id:'PS-03',tenantId:'TN-ANNUR',name:'Muzakki Ketiga',phone:'081200000103',email:'muzakki03@sizisnur.test',address:'VPA RT 03, Batam (alamat sintetis)'},{id:'PS-04',tenantId:'TN-ANNUR',name:'Fatimah',phone:'080000000104',email:'',address:'VPA RT 04, Batam'},{id:'PS-05',tenantId:'TN-ANNUR',name:'Ibrahim',phone:'080000000105',email:'',address:'VPA RT 05, Batam'},{id:'PS-06',tenantId:'TN-ANNUR',name:'Maryam',phone:'080000000106',email:'',address:'VPA RT 02, Batam'},{id:'PS-T2',tenantId:'TN-ALHIKMAH',name:'Muzakki Pertama Al-Hikmah',phone:'081200008888',email:'muzakki.alhikmah@sizisnur.test',address:'Kompleks Buana Citra, Batam (alamat sintetis)'}],
 muzakki:[{id:'MZ-01',tenantId:'TN-ANNUR',personId:'PS-01',cardCode:'KZM-ANNUR-0001',active:true},{id:'MZ-02',tenantId:'TN-ANNUR',personId:'PS-02',cardCode:'KZM-ANNUR-0002',active:true},{id:'MZ-03',tenantId:'TN-ANNUR',personId:'PS-03',cardCode:'KZM-ANNUR-0003',active:true},{id:'MZ-T2',tenantId:'TN-ALHIKMAH',personId:'PS-T2',cardCode:'KZM-T2-001',active:true}],
 transactions:[{id:'TR-001',tenantId:'TN-ANNUR',periodId:'PR-1447',serial:'AM-000001',bundle:1,personId:'PS-01',handledBy:'US-AML',operatorId:null,jiwa:4,lines:[{category:'Zakat Fitrah',type:'uang',value:180000},{category:'Infak/Sedekah',type:'uang',value:20000}],status:'terverifikasi',createdAt:'2026-03-10T08:00:00Z',note:'Data sintetis'},{id:'TR-002',tenantId:'TN-ANNUR',periodId:'PR-1447',serial:'AM-000002',bundle:1,personId:'PS-02',handledBy:'US-AML',operatorId:'US-OPR',jiwa:3,lines:[{category:'Zakat Fitrah',type:'beras',value:7.5}],status:'terverifikasi',createdAt:'2026-03-10T08:10:00Z',note:'Data sintetis'},{id:'TR-003',tenantId:'TN-ANNUR',periodId:'PR-1447',serial:'AM-000003',bundle:1,personId:'PS-03',handledBy:'US-AML',operatorId:null,jiwa:2,lines:[{category:'Zakat Fitrah',type:'uang',value:90000}],status:'pending',createdAt:'2026-03-10T09:00:00Z',expiresAt:'2026-03-11T09:00:00Z',note:'Data sintetis historis; QR sudah tidak aktif'},{id:'TR-T2',tenantId:'TN-ALHIKMAH',periodId:'PR-T2',serial:'T2-000001',bundle:1,personId:'PS-T2',handledBy:'US-T2',operatorId:null,jiwa:1,lines:[{category:'Zakat Fitrah',type:'uang',value:50000}],status:'pending',createdAt:'2026-10-10T09:10:00Z',expiresAt:'2026-10-11T09:10:00Z',note:''}],
 deposits:[{id:'ST-001',tenantId:'TN-ANNUR',periodId:'PR-1447',amilId:'US-AML',transactionIds:['TR-001','TR-002'],declaredMoney:200000,actualMoney:200000,declaredRice:7.5,actualRice:7.5,status:'terverifikasi',createdAt:'2026-03-10T10:00:00Z',verifiedBy:'US-BEN',note:'Setoran contoh'}],
 mustahiks:[{id:'MS-01',tenantId:'TN-ANNUR',personId:'PS-04',rt:'RT 04',asnaf:'Fakir',status:'terverifikasi',income:700000,incomeBand:'<1 JUTA',region:'VPA RT03',job:'Buruh serabutan',housing:'KONTRAKAN',marital:'CERAI MATI',dependents:'4 ATAU LEBIH',converted:false,mualafRoute:false,score:455,jalurFM:'FAKIR',finalStatus:'FAKIR',asnaf:'FAKIR',surveyNote:'Contoh, tidak menyatakan klasifikasi sah.'},{id:'MS-02',tenantId:'TN-ANNUR',personId:'PS-05',rt:'RT 05',asnaf:'Miskin',status:'terverifikasi',income:2300000,incomeBand:'2-3 JUTA',region:'VPA RT03',job:'Pekerja harian',housing:'KONTRAKAN',marital:'MENIKAH',dependents:3,converted:false,mualafRoute:false,score:315,jalurFM:'MISKIN',finalStatus:'MISKIN',asnaf:'MISKIN',surveyNote:'Contoh penilaian.'},{id:'MS-03',tenantId:'TN-ANNUR',personId:'PS-06',rt:'RT 02',asnaf:'Mualaf',status:'terverifikasi',income:1800000,incomeBand:'3-4 JUTA',region:'VPA RT03',job:'Pekerja lepas',housing:'MILIK SENDIRI',marital:'MENIKAH',dependents:2,converted:true,mualafRoute:true,score:220,jalurFM:'CUKUP LAYAK',finalStatus:'MUALAF',asnaf:'MUALAF',surveyNote:'Contoh penilaian.'}],
 allocations:[{id:'AL-001',tenantId:'TN-ANNUR',periodId:'PR-1448',name:'Rencana Tahap 1 — Contoh',status:'disetujui',createdAt:'2027-03-11T10:00:00Z',createdBy:'US-PTG',approvedBy:'US-PGR',items:[{mustahikId:'MS-01',money:100000,rice:0},{mustahikId:'MS-02',money:50000,rice:0},{mustahikId:'MS-03',money:50000,rice:0}],note:'Persentase demo; bukan penetapan hak menurut syariah.'}],
 distributions:[{id:'DS-001',tenantId:'TN-ANNUR',periodId:'PR-1448',allocationId:'AL-001',mustahikId:'MS-01',money:100000,rice:0,status:'tersalurkan',deliveredAt:'2027-03-12T09:00:00Z',deliveredBy:'US-PTG',note:'Simulasi pemberian'}],
 schedule:[{id:'JD-01',tenantId:'TN-ANNUR',periodId:'PR-1447',date:'2026-03-10',shift:'08:00–11:00',amilId:'US-AML',substituteId:null,attendance:'hadir'},{id:'JD-02',tenantId:'TN-ANNUR',periodId:'PR-1447',date:'2026-03-11',shift:'13:00–15:30',amilId:'US-AML2',substituteId:null,attendance:'belum'}],
 notifications:[{id:'NT-01',tenantId:'TN-ANNUR',personId:'PS-01',channel:'Email (simulasi)',subject:'Konfirmasi pembayaran zakat',status:'simulasi',date:'2026-03-10'}],
 audit:[{id:'AU-001',tenantId:'TN-ANNUR',at:'2026-11-14T00:00:00Z',by:'Sistem Demo',type:'SEED',detail:'Dataset awal SiZisNur V5: data operasional sintetis dan dataset Mustahik acuan workbook dipertahankan.'}]
 };
 // Synthetic, non-identifying recipients reproduce only the audited aggregate 21/103/5.
 const syntheticGroups=[
  {start:4,end:23,score:480,route:false,final:'FAKIR',region:'VPA RT03',housing:'KOST',marital:'CERAI MATI',incomeBand:'<1 JUTA',dependents:'4 ATAU LEBIH'},
  {start:24,end:125,score:265,route:false,final:'MISKIN',region:'VPA RT03',housing:'MENUMPANG',marital:'MENIKAH',incomeBand:'2-3 JUTA',dependents:2},
  {start:126,end:129,score:195,route:true,final:'MUALAF',region:'VPA RT03',housing:'MILIK SENDIRI',marital:'MENIKAH',incomeBand:'3-4 JUTA',dependents:1}
 ];
 for(const g of syntheticGroups){for(let n=g.start;n<=g.end;n++){
  const sid='PS-SYN-'+String(n).padStart(3,'0'),mid='MS-SYN-'+String(n).padStart(3,'0');
  data.persons.push({id:sid,tenantId:'TN-ANNUR',name:'Mustahik SiZisNur '+String(n).padStart(3,'0'),phone:'',email:'',address:'Alamat sintetis RT 0'+((n%6)+1)});
  data.mustahiks.push({id:mid,tenantId:'TN-ANNUR',personId:sid,rt:'RT 0'+((n%6)+1),region:g.region,asnaf:g.final,finalStatus:g.final,jalurFM:g.score>360?'FAKIR':g.score>240?'MISKIN':'CUKUP LAYAK',status:'terverifikasi',income:0,incomeBand:g.incomeBand,job:'Data sintetis',housing:g.housing,marital:g.marital,dependents:g.dependents,converted:g.route,mualafRoute:g.route,score:g.score,verifiedBy:'US-PTG',surveyNote:'Data sintetis untuk menguji rekap 1447H; bukan data warga.'});
 }}
 data.datasetProfile='multi-tenant';
 data.datasetLabel='Dataset Multi-Lembaga';
 return clearSeedWorkspace(data);
 }
// Dataset default: one institution (Masjid An-Nur) with the existing workbook-reference
// baseline. The two-institution scenario remains available explicitly via seedMultiTenant().
function seed(){
 const data=seedMultiTenant();
 const tenantId='TN-ANNUR';
 data.datasetProfile='annur-default';
 data.datasetLabel='Dataset Masjid An-Nur';
 data.tenants=data.tenants.filter(item=>item.id===tenantId);
 data.applications=[];
 const tenantCollections=['periods','rules','ruleHistory','persons','muzakki','transactions','deposits','mustahiks','allocations','distributions','schedule','notifications','notificationCampaigns','audit'];
 for(const key of tenantCollections) data[key]=(data[key]||[]).filter(item=>item.tenantId===tenantId);
 data.users=(data.users||[]).filter(item=>item.tenantId===tenantId);
 // Related account collections are rebuilt from the retained Muzakki account during V5 bootstrap.
 data.accounts=[]; data.households=[]; data.muzakkiMemberships=[];
 data.platformAudit=[];
 return data;
 }
let db=safeJSON(localStorage.getItem(DBKEY),null);if(!db||db.version!==5){db=seed();localStorage.setItem(DBKEY,JSON.stringify(db))}
// Period classification is persisted explicitly. Older browser-local V5 records are migrated once from their historical name.
let periodClassificationMigrated=false;for(const period of db.periods||[]){if(typeof period.isRamadan!=='boolean'){period.isRamadan=/ramadan|ramadhan/i.test(String(period.name||''));periodClassificationMigrated=true}}if(periodClassificationMigrated)localStorage.setItem(DBKEY,JSON.stringify(db));
window.__SIZISNUR_PERIOD_LABEL=period=>`${String(period?.name||'Periode arsip')}${period?.isRamadan?' · رَمَضَان':''}`;
window.__SIZISNUR_PERIOD_BADGE=period=>period?.isRamadan?'<span class="tag info">Ramadhan</span>':'';
function mustahikRegistrationDate(value){
 if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
 const date=value?new Date(value):new Date();
 const safe=Number.isNaN(date.getTime())?new Date():date;
 return `${safe.getFullYear()}-${String(safe.getMonth()+1).padStart(2,'0')}-${String(safe.getDate()).padStart(2,'0')}`;
}
function mustahikRegistrationPrefix(dateValue){const date=mustahikRegistrationDate(dateValue);const [year,month,day]=date.split('-');return `${day}${month}${year.slice(-2)}`}
function nextMustahikRegistrationId(tenantKey,dateValue,exclude=null){
 const prefix=mustahikRegistrationPrefix(dateValue);let max=0;
 for(const item of db.mustahiks||[]){if(item===exclude||item.tenantId!==tenantKey)continue;const code=String(item.registrationId||'');if(code.startsWith(prefix)&&/^\d{4,}$/.test(code.slice(6)))max=Math.max(max,Number(code.slice(6))||0)}
 return prefix+String(max+1).padStart(4,'0');
}
function ensureMustahikRegistrationId(record,dateValue=null){
 if(!record?.tenantId)throw Error('Data Mustahik tidak memiliki identitas lembaga yang valid');
 const current=String(record.registrationId||'').trim();
 const duplicate=current&&db.mustahiks.some(item=>item!==record&&item.tenantId===record.tenantId&&item.registrationId===current);
 if(/^\d{10,}$/.test(current)&&!duplicate){const registrationDate=record.registrationDate||mustahikRegistrationDate(dateValue||record.createdAt||now());const changed=record.registrationDate!==registrationDate;record.registrationDate=registrationDate;return changed}
 const registrationDate=mustahikRegistrationDate(dateValue||record.registrationDate||record.createdAt||now());
 record.registrationDate=registrationDate;record.registrationId=nextMustahikRegistrationId(record.tenantId,registrationDate,record);return true;
}
function migrateMustahikRegistrationIds(){let changed=false;for(const record of db.mustahiks||[]){if(ensureMustahikRegistrationId(record))changed=true}return changed}
if(migrateMustahikRegistrationIds())localStorage.setItem(DBKEY,JSON.stringify(db));
const databaseReplaceListeners=new Set()
function replaceDatabase(nextDatabase){db=nextDatabase;databaseReplaceListeners.forEach(listener=>{try{listener(nextDatabase)}catch(error){console.error('Database replacement listener failed',error)}})}
function onDatabaseReplace(listener){if(typeof listener!=='function')throw new TypeError('Database replacement listener must be a function');databaseReplaceListeners.add(listener);return()=>databaseReplaceListeners.delete(listener)}
// Remove the retired Amil-incentive settings from older browser-local V5 backups.
// No active calculation or payment flow reads these historical rule properties.
let retiredAmilRuleFieldsMigrated=false
for(const rule of db.rules||[]){for(const key of ['monthlyIncentive','method']){if(Object.prototype.hasOwnProperty.call(rule,key)){delete rule[key];retiredAmilRuleFieldsMigrated=true}}}
if(retiredAmilRuleFieldsMigrated)localStorage.setItem(DBKEY,JSON.stringify(db))
// Upgrade legacy synthetic demo accounts that predate mandatory phone capture.
const demoContactPhones={'US-ADM':'081200001101','US-PGR':'081200001102','US-PTG':'081200001103','US-AML':'081200001104','US-AML2':'081200001105','US-OPR':'081200001106','US-BEN':'081200001107','US-REL':'081200001108','US-T2':'081200001109','US-MZK':'081200000101'}
let demoContactsMigrated=false
for(const account of db.users||[]){if(!String(account.phone||'').trim()&&demoContactPhones[account.id]){account.phone=demoContactPhones[account.id];account.emailVerifiedAt??=null;account.phoneVerifiedAt??=null;demoContactsMigrated=true}}
if(demoContactsMigrated)localStorage.setItem(DBKEY,JSON.stringify(db))
let session=safeJSON(sessionStorage.getItem(SESSIONKEY),null)||safeJSON(localStorage.getItem(SESSIONKEY),null);
let state={page:session?'dashboard':'landing',modal:null,filters:{},publicTab:'dashboard',pageTab:'list',ruleEditMode:false,ruleDraft:null,ruleReplaySourceId:null,pendingRuleUpdate:null};
let topbarClockTimer=null;
const persist=()=>localStorage.setItem(DBKEY,JSON.stringify(db));
function tenantId(){return user()?.tenantId||'TN-ANNUR'}
function scoped(collection){return db[collection].filter(x=>x.tenantId===tenantId())}
function tenant(){return db.tenants.find(t=>t.id===tenantId())}
function user(){return db.users.find(u=>u.id===session?.userId&&u.active)||db.platformAdmins?.find(u=>u.id===session?.userId&&u.active&&u.scope==='platform')||null}
function rule(){return db.rules.find(r=>r.tenantId===tenantId())}
function activePeriod(){return scoped('periods').find(p=>p.status==='aktif')||null}
function person(pid){return db.persons.find(p=>p.id===pid&&p.tenantId===tenantId())}
function displayName(record,fallback='—'){if(!record)return fallback;const name=String(record.name??record.displayName??'').trim();if(!name)return fallback;const callName=String(record.callName||'').trim();return callName&&callName.toLocaleLowerCase('id-ID')!==name.toLocaleLowerCase('id-ID')?`${name} (${callName})`:name}
function profileAvatarMarkup(record,extraClass=''){
 const name=String(record?.name||record?.displayName||'Pengguna').trim();
 const initial=name.split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase()||'P';
 const candidate=String(record?.photoUrl||'').trim();
 const photoUrl=/^https?:\/\/[^\s<>"']+$/i.test(candidate)?candidate:'';
 return `<span class="avatar ${e(extraClass)}" aria-label="Foto profil ${e(name)}">${e(initial)}${photoUrl?`<img class="avatar-photo" src="${e(photoUrl)}" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">`:''}</span>`;
}
function identityPeekMarkup(record,label,roleOverride=''){
 if(!record)return e(label??'—');
 const name=String(record.name??record.displayName??'').trim();
 if(!name)return e(label??'—');
 const callName=String(record.callName||'').trim();
 const role=String(roleOverride||record.role||(record.scope==='platform'?'Admin SiZisNur':'Pengguna')).trim();
 const candidate=String(record.photoUrl||'').trim();
 const photoUrl=/^https?:\/\/[^\s<>"']+$/i.test(candidate)?candidate:'';
 const visible=label===undefined?displayName(record):String(label??'');
 return `<button type="button" class="identity-peek-trigger" data-identity-peek-trigger data-identity-peek-name="${e(name)}" data-identity-peek-call-name="${e(callName)}" data-identity-peek-role="${e(role)}" data-identity-peek-photo="${e(photoUrl)}" aria-haspopup="true" aria-expanded="false" aria-label="Lihat profil ${e(name)}${role?`, ${e(role)}`:''}"><span>${e(visible)}</span></button>`;
}
function identityPeekUser(uid,label){
 if(!uid)return e(label??'—');
 const key=String(uid);
 const record=db.users.find(item=>item.id===key&&item.tenantId===tenantId())||db.platformAdmins?.find(item=>item.id===key&&item.active!==false);
 return record?identityPeekMarkup(record,label===undefined?displayName(record):label):e(label??'—');
}
function identityPeekByName(value){
 const name=String(value??'').trim();
 if(!name)return e(value??'—');
 const matches=(db.users||[]).filter(item=>item.tenantId===tenantId()&&displayName(item)===name);
 return matches.length===1?identityPeekMarkup(matches[0],name):e(name);
}
function who(uid){const u=db.users.find(x=>x.id===uid&&x.tenantId===tenantId());return u?displayName(u):'—'}
function can(page){const p=PAGES[page],u=user();if(!u||!p)return false;if(page==='workbook'&&u.tenantId!=='TN-ANNUR')return false;return p[2]==='Semua'||p[2].includes(u.role)}
function check(page){if(!can(page))throw Error('Role ini tidak memiliki izin pada modul tersebut (simulasi).')}
function assertRole(roles){if(!user()||!roles.includes(user().role))throw Error('Aksi tidak diizinkan untuk role '+(user()?.role||'publik'))}
function aud(type,detail){const actor=user();db.audit.unshift({id:id('AU'),tenantId:tenantId(),at:now(),by:actor?displayName(actor):'Publik',type,detail});persist()}
function login(uid,remember=false){saveModalDrafts();const u=db.users.find(x=>x.id===uid&&x.active)||db.platformAdmins?.find(x=>x.id===uid&&x.active&&x.scope==='platform');if(!u)return toast('Akun tidak tersedia','error');session={userId:uid,remember,lastActive:Date.now(),scope:u.scope||'tenant'};sessionStorage.removeItem(SESSIONKEY);localStorage.removeItem(SESSIONKEY);(remember?localStorage:sessionStorage).setItem(SESSIONKEY,JSON.stringify(session));state.page=u.scope==='platform'?'platform-admin':'dashboard';state.modal=null;render()}
function logout(){saveModalDrafts();session=null;sessionStorage.removeItem(SESSIONKEY);localStorage.removeItem(SESSIONKEY);state.page='landing';state.modal=null;render()}
function touch(){if(!session)return;if(!session.remember&&Date.now()-session.lastActive>30*60*1000){logout();toast('Sesi berakhir setelah 30 menit tidak aktif','error');return}session.lastActive=Date.now();(session.remember?localStorage:sessionStorage).setItem(SESSIONKEY,JSON.stringify(session))}
setInterval(()=>{if(session&&!session.remember&&Date.now()-session.lastActive>30*60*1000){logout();toast('Sesi demo kedaluwarsa','error')}},60000);
let toastTimer;function toast(m,type=''){const h=document.getElementById('toast-host');h.innerHTML='<div class="notice '+e(type)+'">'+e(m)+'</div>';clearTimeout(toastTimer);toastTimer=setTimeout(()=>h.innerHTML='',4800)}
const tag=s=>{const cls={aktif:'ok',terverifikasi:'ok',disetujui:'ok',tersalurkan:'ok',hadir:'ok',selesai:'ok',arsip:'info',menunggu:'warn',diajukan:'warn',pending:'warn',belum:'warn',selisih:'bad',batal:'bad',ditolak:'bad',tidak_hadir:'bad'}[s]||'info';return `<span class="tag ${cls}">${e(String(s).replaceAll('_',' '))}</span>`};
const fld=(label,name,value='',type='text',extra='')=>{const idr=/data-format\s*=\s*["\']idr["\']/i.test(extra);const digits=String(value??'').replace(/\D/g,'');const shown=idr&&digits?new Intl.NumberFormat('id-ID',{maximumFractionDigits:0}).format(Number(digits)):value;const contactAttrs=type==='tel'?'inputmode="tel" maxlength="24" pattern="[+]?[0-9][0-9\\s().-]{7,22}" data-contact-type="phone"':type==='email'?'inputmode="email" maxlength="160" data-contact-type="email"':'';return `<div class="field"><label for="${e(name)}">${e(label)}</label><input id="${e(name)}" name="${e(name)}" type="${e(type)}" value="${e(shown)}" ${contactAttrs} ${extra}></div>`};
const validEmailInput=value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value||'').trim());
const validPhoneInput=value=>{const raw=String(value||'').trim();const digits=raw.replace(/\D/g,'');return Boolean(raw&&/^\+?[0-9][0-9\s().-]*$/.test(raw)&&digits.length>=9&&digits.length<=15)};
const validNikInput=value=>{ const raw=String(value||'').trim(); if(!raw)return true; return /^\d{16}$/.test(raw) && !/^0{16}$/.test(raw) && raw.slice(0,2)!=='00'; };
function contactInputError(input){const value=String(input?.value||'').trim();if(!value)return '';const mode=input?.dataset?.contactMode||input?.getAttribute?.('data-contact-mode')||'';if(mode==='email-or-phone')return value.includes('@')?(validEmailInput(value)?'':'Format email belum valid.'): (validPhoneInput(value)?'':'Nomor WhatsApp hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit).');const type=String(input?.type||'').toLowerCase();const kind=input?.dataset?.contactType||input?.getAttribute?.('data-contact-type')||'';if(type==='email'||kind==='email')return validEmailInput(value)?'':'Format email belum valid.';if(type==='tel'||kind==='phone')return validPhoneInput(value)?'':'Nomor WhatsApp hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit).';return ''}
document.addEventListener('input',event=>{ const input=event.target; if(!input)return; if(input.name==='nik'){ const cleaned=String(input.value||'').replace(/\D/g,'').slice(0,16); if(cleaned!==input.value)input.value=cleaned; return; } if(String(input.type||'').toLowerCase()==='tel'){ const cleaned=String(input.value||'').replace(/[^0-9+().\s-]/g,''); if(cleaned!==input.value)input.value=cleaned; } },true);
document.addEventListener('submit',event=>{const form=event.target?.closest?.('form')||event.target;if(!form?.querySelectorAll)return;const fields=[...form.querySelectorAll('input,textarea')];for(const input of fields){const message=contactInputError(input);if(message){event.preventDefault?.();event.stopImmediatePropagation?.();toast(message,'error');input.focus?.();return}}if(form.getAttribute?.('data-require-contact')==='email-or-phone'){const email=String(form.querySelector('[name="email"]')?.value||'').trim();const phone=String(form.querySelector('[name="phone"]')?.value||'').trim();if(!email&&!phone){event.preventDefault?.();event.stopImmediatePropagation?.();toast('Isi minimal salah satu kontak aktif: email atau nomor WhatsApp.','error');return}}},true);
document.addEventListener('invalid', function (event) { const target = event.target; if (!target || !target.validity) return; target.setCustomValidity(''); if (!target.validity.valid) { if (target.validity.valueMissing) { if (target.type === 'checkbox') { target.setCustomValidity('Silakan centang kotak ini jika Anda ingin melanjutkan.'); } else if (target.tagName === 'SELECT') { target.setCustomValidity('Silakan pilih salah satu opsi pada daftar.'); } else { target.setCustomValidity('Kolom ini wajib diisi.'); } } else if (target.validity.typeMismatch) { if (target.type === 'email') { target.setCustomValidity('Masukkan alamat email yang valid.'); } else if (target.type === 'url') { target.setCustomValidity('Masukkan tautan URL yang valid (diawali http:// atau https://).'); } } else if (target.validity.tooShort) { target.setCustomValidity(`Minimal harus ${target.minLength} karakter.`); } else if (target.validity.tooLong) { target.setCustomValidity(`Maksimal ${target.maxLength} karakter.`); } else if (target.validity.rangeUnderflow) { target.setCustomValidity(`Nilai minimal adalah ${target.min}.`); } else if (target.validity.rangeOverflow) { target.setCustomValidity(`Nilai maksimal adalah ${target.max}.`); } else if (target.validity.patternMismatch) { target.setCustomValidity('Format isian tidak sesuai ketentuan.'); } } }, true); ['input', 'change'].forEach(function (eventType) { document.addEventListener(eventType, function (event) { if (event.target && typeof event.target.setCustomValidity === 'function') { event.target.setCustomValidity(''); } }, true); });
const sel=(label,name,options,val='',extra='')=>`<div class="field"><label for="${e(name)}">${e(label)}</label><select name="${e(name)}" id="${e(name)}" ${extra}>${options.map(o=>{const v=Array.isArray(o)?o[0]:o,t=Array.isArray(o)?o[1]:o;return `<option value="${e(v)}" ${String(v)===String(val)?'selected':''}>${e(t)}</option>`}).join('')}</select></div>`;
const textarea=(label,name,value='',extra='')=>`<div class="field full"><label for="${e(name)}">${e(label)}</label><textarea id="${e(name)}" name="${e(name)}" ${extra}>${e(value)}</textarea></div>`;
const btn=(title,act,cls='',data='')=>`<button type="button" class="btn ${cls}" data-action="${act}" ${data}>${title}</button>`;
const frmBtn=(label='Simpan perubahan')=>`<div class="form-actions"><button class="btn primary" type="submit">${label}</button></div>`;
const boxhead=(title,description='',action='')=>`<div class="page-head"><div><h2>${title}</h2><p>${description}</p></div><div class="actions">${action}</div></div>`;
const TABLE_PAGE_SIZE = 10;
const tableRegistry = new Map();
const tablePageState = new Map();
const tableOccurrences = new Map();
function tablePlain(value) { return String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/\s+/g, ' ').trim() }
function tableHash(value) { let hash = 2166136261; for (let i = 0; i < value.length; i += 1) { hash ^= value.charCodeAt(i); hash = Math.imul(hash, 16777619) } return (hash >>> 0).toString(36) }
function paginateRows(rows, page = 1, pageSize = TABLE_PAGE_SIZE) {
 const size = Math.max(1, Math.floor(Number(pageSize) || TABLE_PAGE_SIZE));
 const total = Array.isArray(rows) ? rows.length : 0;
 const totalPages = Math.max(1, Math.ceil(total / size));
 const currentPage = Math.max(1, Math.min(totalPages, Math.floor(Number(page) || 1)));
 const startIndex = (currentPage - 1) * size;
 return { page: currentPage, pageSize: size, total, totalPages, startIndex, endIndex: Math.min(total, startIndex + size), rows: (Array.isArray(rows) ? rows : []).slice(startIndex, startIndex + size) };
}
function renderTableBlock(id) {
 const record = tableRegistry.get(id); if (!record) return '';
 const { headers, rows, empty } = record;
 const page = paginateRows(rows, tablePageState.get(id) || 1);
 tablePageState.set(id, page.page);
 const body = rows.length ? page.rows.map(r => `<tr>${(Array.isArray(r) ? r : [r]).map(c => `<td>${c ?? ''}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}" class="empty">${empty}</td></tr>`;
 let pagination = '';
 if (page.total > TABLE_PAGE_SIZE) {
  const firstPage = Math.max(1, Math.min(page.page - 2, page.totalPages - 4));
  const lastPage = Math.min(page.totalPages, firstPage + 4);
  const pageButtons = [];
  if (firstPage > 1) pageButtons.push(`<button type="button" class="table-page-btn" data-table-page="1" aria-label="Halaman 1">1</button>${firstPage > 2 ? '<span class="table-page-ellipsis" aria-hidden="true">…</span>' : ''}`);
  for (let n = firstPage; n <= lastPage; n += 1) pageButtons.push(`<button type="button" class="table-page-btn" data-table-page="${n}" ${n === page.page ? 'aria-current="page"' : ''} aria-label="Halaman ${n}">${n}</button>`);
  if (lastPage < page.totalPages) pageButtons.push(`${lastPage < page.totalPages - 1 ? '<span class="table-page-ellipsis" aria-hidden="true">…</span>' : ''}<button type="button" class="table-page-btn" data-table-page="${page.totalPages}" aria-label="Halaman ${page.totalPages}">${page.totalPages}</button>`);
  pagination = `<nav class="table-pagination" aria-label="Navigasi halaman tabel"><div class="table-page-summary"><span>Menampilkan <b>${page.startIndex + 1}–${page.endIndex}</b> dari <b>${page.total.toLocaleString('id-ID')}</b> data</span><small>10 data per halaman</small></div><div class="table-page-controls"><button type="button" class="table-page-btn table-page-prev" data-table-page="${page.page - 1}" ${page.page === 1 ? 'disabled' : ''} aria-label="Halaman sebelumnya">‹ <span>Sebelumnya</span></button><div class="table-page-numbers">${pageButtons.join('')}</div><button type="button" class="table-page-btn table-page-next" data-table-page="${page.page + 1}" ${page.page === page.totalPages ? 'disabled' : ''} aria-label="Halaman berikutnya"><span>Selanjutnya</span> ›</button></div></nav>`;
 }
 return `<div class="table-component" data-table-component="${id}"><div class="table-wrap"><table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>${pagination}</div>`;
}
function table(headers, rows, empty = 'Belum ada data') {
 const safeHeaders = Array.isArray(headers) ? headers : [];
 const safeRows = Array.isArray(rows) ? rows : [];
 const signature = `${state.page || 'page'}|${safeHeaders.map(tablePlain).join('\u001f')}|${safeRows.map(r => tablePlain(Array.isArray(r) ? r[0] : r)).join('\u001f')}|${safeRows.length}`;
 const baseId = `table-${tableHash(signature)}`;
 const occurrence = (tableOccurrences.get(baseId) || 0) + 1;
 tableOccurrences.set(baseId, occurrence);
 const id = `${baseId}-${occurrence}`;
 tableRegistry.set(id, { headers: safeHeaders, rows: safeRows, empty });
 return renderTableBlock(id);
}
let identityPeekPopover=null;
let identityPeekTrigger=null;
let identityPeekPinned=false;
let identityPeekCloseTimer=null;
function identityPeekInitials(name){return String(name||'Pengguna').trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toLocaleUpperCase('id-ID')||'P'}
function ensureIdentityPeekPopover(){
 if(identityPeekPopover)return identityPeekPopover;
 identityPeekPopover=document.createElement('div');
 identityPeekPopover.className='identity-peek-popover';
 identityPeekPopover.id='identity-peek-popover';
 identityPeekPopover.setAttribute('role','tooltip');
 identityPeekPopover.setAttribute('data-identity-peek-popover','');
 identityPeekPopover.hidden=true;
 document.body.appendChild(identityPeekPopover);
 return identityPeekPopover;
}
function closeIdentityPeek(){
 if(identityPeekCloseTimer){clearTimeout(identityPeekCloseTimer);identityPeekCloseTimer=null}
 if(identityPeekTrigger){identityPeekTrigger.setAttribute?.('aria-expanded','false');identityPeekTrigger.removeAttribute?.('aria-describedby')}
 if(identityPeekPopover){identityPeekPopover.hidden=true;identityPeekPopover.setAttribute('aria-hidden','true')}
 identityPeekTrigger=null;
 identityPeekPinned=false;
}
function openIdentityPeek(trigger,pinned=false){
 if(!trigger)return;
 if(identityPeekCloseTimer){clearTimeout(identityPeekCloseTimer);identityPeekCloseTimer=null}
 const popover=ensureIdentityPeekPopover();
 const name=String(trigger.dataset?.identityPeekName||'Pengguna');
 const callName=String(trigger.dataset?.identityPeekCallName||'').trim();
 const role=String(trigger.dataset?.identityPeekRole||'Pengguna');
 const photo=String(trigger.dataset?.identityPeekPhoto||'');
 const showCallName=callName&&callName.toLocaleLowerCase('id-ID')!==name.toLocaleLowerCase('id-ID');
 const imageMarkup=photo?`<img class="avatar-photo" src="${e(photo)}" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">`:'';
 popover.innerHTML=`<div class="identity-peek-card"><span class="avatar identity-peek-avatar">${e(identityPeekInitials(name))}${imageMarkup}</span><span class="identity-peek-copy"><b>${e(name)}</b>${showCallName?`<small>Panggilan: ${e(callName)}</small>`:''}<span class="identity-peek-role">${e(role)}</span></span></div>`;
 popover.hidden=false;
 popover.setAttribute('aria-hidden','false');
 if(identityPeekTrigger&&identityPeekTrigger!==trigger){identityPeekTrigger.setAttribute?.('aria-expanded','false');identityPeekTrigger.removeAttribute?.('aria-describedby')}
 identityPeekTrigger=trigger;
 identityPeekPinned=Boolean(pinned);
 trigger.setAttribute?.('aria-expanded','true');
 trigger.setAttribute?.('aria-describedby','identity-peek-popover');
 const rect=trigger.getBoundingClientRect?.();
 if(rect){
  const bounds=popover.getBoundingClientRect?.()||{width:292,height:76};
  const width=bounds.width||292;
  const height=bounds.height||76;
  const left=Math.max(12,Math.min(window.innerWidth-width-12,rect.left));
  const below=window.innerHeight-rect.bottom;
  const top=below>=height+12||rect.top<height+12?Math.min(window.innerHeight-height-12,rect.bottom+8):Math.max(12,rect.top-height-8);
  popover.style.left=`${left}px`;
  popover.style.top=`${top}px`;
 }
}
function scheduleIdentityPeekClose(){
 if(identityPeekPinned)return;
 if(identityPeekCloseTimer)clearTimeout(identityPeekCloseTimer);
 identityPeekCloseTimer=setTimeout(()=>{identityPeekCloseTimer=null;closeIdentityPeek()},150);
}
document.addEventListener('pointerover',event=>{
 if(event.pointerType==='touch')return;
 const trigger=event.target?.closest?.('[data-identity-peek-trigger]');
 if(trigger)openIdentityPeek(trigger,false);
 else if(event.target?.closest?.('[data-identity-peek-popover]')&&identityPeekCloseTimer){clearTimeout(identityPeekCloseTimer);identityPeekCloseTimer=null}
});
document.addEventListener('pointerout',event=>{
 const fromTrigger=event.target?.closest?.('[data-identity-peek-trigger]');
 const fromPopover=event.target?.closest?.('[data-identity-peek-popover]');
 const related=event.relatedTarget;
 if(fromTrigger&&(related?.closest?.('[data-identity-peek-popover]')||related?.closest?.('[data-identity-peek-trigger]')===fromTrigger))return;
 if(fromPopover&&related?.closest?.('[data-identity-peek-trigger]'))return;
 if(fromTrigger||fromPopover)scheduleIdentityPeekClose();
});
document.addEventListener('focusin',event=>{
 const trigger=event.target?.closest?.('[data-identity-peek-trigger]');
 if(trigger)openIdentityPeek(trigger,false);
});
document.addEventListener('focusout',event=>{
 if(event.target?.closest?.('[data-identity-peek-trigger]'))scheduleIdentityPeekClose();
});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&identityPeekPopover&&!identityPeekPopover.hidden)closeIdentityPeek()});
window.addEventListener('scroll',()=>{if(identityPeekPopover&&!identityPeekPopover.hidden)closeIdentityPeek()},{passive:true});
window.addEventListener('resize',()=>{if(identityPeekPopover&&!identityPeekPopover.hidden)closeIdentityPeek()});
function stat(label,value,detail,icon='◈'){return `<article class="card stat"><div class="top"><span>${label}</span><span class="stat-icon">${icon}</span></div><strong>${value}</strong><small>${detail||'Data simulasi'}</small></article>`}
const MODAL_DRAFT_PREFIX='sizisnur.modalDraft.v1:';
function modalDraftKey(form){
 if(!form?.closest?.('.modal'))return null;
 const actor=user?.();let tenant='';try{tenant=tenantId?.()||''}catch(_error){}
 const identity=[state.page||'',tenant,actor?.id||session?.userId||'guest',actor?.scope||'tenant',form.dataset?.form||form.dataset?.v5Form||form.dataset?.rootForm||form.dataset?.protoForm||form.dataset?.authForm||form.dataset?.publicIntakeForm||form.id||'form',form.dataset?.id||form.dataset?.stage||form.dataset?.profile||'new'];
 return MODAL_DRAFT_PREFIX+encodeURIComponent(JSON.stringify(identity));
}
function saveModalDraft(form){
 const key=modalDraftKey(form);if(!key)return false;form.__modalDraftKey=key;
 try{
  const fields={},unnamed={};
  Array.from(form.elements||[]).forEach((control,index)=>{
   const name=control?.name,type=String(control?.type||'').toLowerCase();
   if(['button','submit','reset','file','password'].includes(type))return;
   if(!name){
    const tag=String(control?.tagName||'').toLowerCase();
    if(!['input','select','textarea'].includes(tag))return;
    if(type==='checkbox'||type==='radio')unnamed[index]={tag,type,value:String(control.value??''),checked:!!control.checked};
    else unnamed[index]={tag,type,value:String(control.value??'')};
    return;
   }
   if(type==='radio'){
    if(!fields[name])fields[name]={kind:'radio',value:null};
    if(control.checked)fields[name].value=String(control.value);
   }else if(type==='checkbox'){
    if(!fields[name])fields[name]={kind:'checkbox',values:[]};
    if(control.checked)fields[name].values.push(String(control.value));
   }else if(control.tagName==='SELECT'&&control.multiple){
    fields[name]={kind:'multiple',values:Array.from(control.options||[]).filter(option=>option.selected).map(option=>String(option.value))};
   }else fields[name]={kind:'value',value:String(control.value??'')};
  });
  const shared=form.querySelector?.('[data-shared-transaction="yes"]');
  const sharedLines=shared?Array.from(shared.querySelectorAll('[data-transaction-line]')).map(row=>{
   const values={};row.querySelectorAll('[data-line-field]').forEach(control=>{
    const field=control.dataset.lineField,type=String(control.type||'').toLowerCase();
    values[field]=type==='checkbox'?{value:String(control.value??''),checked:!!control.checked}:{value:String(control.value??''),autoFill:control.dataset.autoFill};
   });return values;
  }):null;
  sessionStorage.setItem(key,JSON.stringify({version:2,savedAt:Date.now(),fields,unnamed,sharedLines}));return true;
 }catch(error){console.warn('Tidak dapat menyimpan draft modal pada sesi ini.',error);return false}
}
function restoreModalDraft(form){
 const key=modalDraftKey(form);if(!key)return false;form.__modalDraftKey=key;
 try{
  const saved=JSON.parse(sessionStorage.getItem(key)||'null');if(!saved||![1,2].includes(saved.version)||!saved.fields)return false;
  if(Array.isArray(saved.sharedLines)&&saved.sharedLines.length){
   const restoreShared=window.__SIZISNUR_RESTORE_TRANSACTION_LINES;
   if(typeof restoreShared==='function')restoreShared(form,saved.sharedLines);
   else {
    const shared=form.querySelector?.('[data-shared-transaction="yes"]');const host=shared?.querySelector('[data-transaction-lines]');const add=shared?.querySelector('[data-shared-transaction-action="add-line"]');
    if(host&&add){host.querySelectorAll('[data-transaction-line]').forEach((row,index)=>{if(index>0)row.remove()});for(let i=1;i<saved.sharedLines.length&&i<12;i++)add.click();Array.from(host.querySelectorAll('[data-transaction-line]')).forEach((row,index)=>{const values=saved.sharedLines[index]||{};Object.entries(values).forEach(([name,entry])=>{const control=row.querySelector(`[data-line-field="${name}"]`);if(!control)return;if(String(control.type).toLowerCase()==='checkbox')control.checked=!!entry.checked;else control.value=entry.value??'';if(entry.autoFill!==undefined)control.dataset.autoFill=entry.autoFill})});window.__SIZISNUR_UPDATE_TRANSACTION_FORM?.(shared)}
   }
  }
  Object.entries(saved.fields).forEach(([name,entry])=>{
   const matches=Array.from(form.elements||[]).filter(control=>control?.name===name);if(!matches.length)return;
   if(entry.kind==='radio')matches.forEach(control=>{control.checked=entry.value!==null&&String(control.value)===String(entry.value)});
   else if(entry.kind==='checkbox'){const values=new Set(entry.values||[]);matches.forEach(control=>{control.checked=values.has(String(control.value))})}
   else if(entry.kind==='multiple'){const values=new Set(entry.values||[]);matches.forEach(control=>Array.from(control.options||[]).forEach(option=>{option.selected=values.has(String(option.value))}))}
   else if(matches[0])matches[0].value=entry.value??'';
  });
  Object.entries(saved.unnamed||{}).forEach(([index,entry])=>{const control=Array.from(form.elements||[])[Number(index)];if(!control||control.name||String(control.tagName||'').toLowerCase()!==entry.tag||String(control.type||'').toLowerCase()!==entry.type)return;if(entry.type==='checkbox'||entry.type==='radio')control.checked=!!entry.checked;else control.value=entry.value??''});
  const domicile=window.__SIZISNUR_REFRESH_DOMICILE;
  if(typeof domicile==='function'&&form.querySelector?.('[name="rwId"]'))domicile(form,{rwId:form.elements?.rwId?.value||'',rtId:form.elements?.rtId?.value||''});
  return true;
 }catch(error){console.warn('Tidak dapat memulihkan draft modal.',error);return false}
}
function saveModalDrafts(root=document){const forms=root?.querySelectorAll?.('.modal form')||[];let saved=0;forms.forEach(form=>{if(saveModalDraft(form))saved++});return saved}
function restoreModalDrafts(root=document){const forms=root?.querySelectorAll?.('.modal form')||[];let restored=0;forms.forEach(form=>{if(restoreModalDraft(form))restored++});return restored}
function clearModalDraft(form){const key=form?.__modalDraftKey||modalDraftKey(form);if(!key)return false;try{sessionStorage.removeItem(key);form.__modalDraftKey=null;return true}catch(_error){return false}}
window.addEventListener('pagehide',()=>saveModalDrafts());
const modal=(title,body,large=false)=>{saveModalDrafts();state.modal={title,body,large};renderModal()};
function requestLogout(){
 if(!user())return logout();
 modal('Konfirmasi logout',`<div class="logout-confirm">
  <div class="logout-confirm-main">
   <span class="logout-confirm-icon" aria-hidden="true">⍈</span>
   <div class="logout-confirm-copy">
    <span class="logout-confirm-eyebrow">SESI AKUN SIZISNUR</span>
    <p class="logout-confirm-question">Apakah Anda yakin ingin keluar dari akun?</p>
    <p class="logout-confirm-note">Sesi Anda akan diakhiri dan Anda perlu masuk kembali untuk melanjutkan aktivitas.</p>
   </div>
  </div>
  <div class="logout-confirm-actions">
   <button type="button" class="btn" data-action="cancel-logout">Tetap di sini</button>
   <button type="button" class="btn danger" data-action="confirm-logout">Ya, keluar</button>
  </div>
 </div>`);
}
function renderModal(){let m=document.getElementById('modal-root');if(!m)return;if(!state.modal){saveModalDrafts(m);m.innerHTML='';return}m.innerHTML=`<div class="modal-backdrop" data-action="close-modal-bg"><section role="dialog" aria-modal="true" aria-label="${e(state.modal.title)}" class="modal ${state.modal.large?'large':''}"><div class="modal-head"><h3>${e(state.modal.title)}</h3><button class="close" data-action="close-modal" aria-label="Tutup">×</button></div>${state.modal.body}</section></div>`;restoreModalDrafts(m)}
function navigate(page) { if (page !== 'public' && !can(page)) { const errorPages = window.__SIZISNUR_ERROR_PAGES; if (errorPages) { errorPages.show(user() ? 403 : 401); return; } toast('Tidak tersedia untuk role ini', 'error'); return; } saveModalDrafts(); document.body.classList.remove('nav-open'); state.page = page; state.modal = null; render(); window.scrollTo(0, 0); }
function nav(){let group1=['dashboard','my-zis','muzakki-services','pay-plan','transactions','muzakki','deposits','ledger','corrections','mustahik','allocation','distribution','reports','workbook'];let group2=['account','periods','settings','schedule','notifications','tenant','users','audit','amil-guide','public-intake-manager','prototype','help'];let u=user();let primaryLabel=u?.role==='Muzakki'?'Menu Akun Muzakki':'Operasional Zakat';let secondaryLabel=u?.role==='Muzakki'?'Bantuan & Lainnya':'Manajemen & Sistem';let make=arr=>arr.filter(can).map(k=>`<button class="nav-btn ${state.page===k?'active':''}" data-action="navigate" data-page="${k}"><span class="ic">${PAGES[k][1]}</span>${PAGES[k][0]}</button>`).join('');return `<aside class="side" id="side"><div class="brand"><img class="brand-logo" src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur"><div><b>SiZisNur</b><small>Administrasi ZIS · V5</small></div></div><div class="menu-label">${primaryLabel}</div>${make(group1)}<div class="menu-label">${secondaryLabel}</div>${make(group2)}<div class="side-foot"><button class="sidebar-home" data-action="landing">← Beranda SiZisNur</button><br><span class="status-dot"></span> Berjalan secara lokal / offline<br>Prototype fungsional — bukan data produksi<br>© SiZisNur V5 · ${e(db.datasetLabel || 'Dataset Masjid An-Nur')}</div></aside>`}
function formatHijriDeviceDate(date){ const activeRule = rule(); const dayOffset = Number.isInteger(Number(activeRule?.hijriDayOffset)) ? Number(activeRule.hijriDayOffset) : -1; const maghribShift = date.getHours() >= 18 ? 1 : 0; const totalShiftDays = dayOffset + maghribShift; const adjustedDate = new Date(date.getTime() + (totalShiftDays * 24 * 60 * 60 * 1000)); const locales=['id-ID-u-ca-islamic-umalqura','id-ID-u-ca-islamic','id-ID-u-ca-islamic-civil']; for(const locale of locales){ try{ const formatter=new Intl.DateTimeFormat(locale,{day:'numeric',month:'long',year:'numeric'}); const parts=formatter.formatToParts?formatter.formatToParts(adjustedDate):[]; const part=type=>parts.find(item=>item.type===type)?.value; const day=part('day'),month=part('month'),year=part('year'); if(day&&month&&year)return `${day} ${month} ${year} H`; const formatted=formatter.format(adjustedDate).replace(/\s*H?$/,'').trim(); if(formatted)return `${formatted} H`; }catch(_error){} } return 'Kalender Hijriah tidak tersedia'; }
function updateTopbarClock(){ const timeNode=document.getElementById('topbar-clock-time'); const hijriNode=document.getElementById('topbar-clock-hijri'); if(!timeNode||!hijriNode)return; const nowDate=new Date(); timeNode.textContent=new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(nowDate); hijriNode.textContent=formatHijriDeviceDate(nowDate); const isAfterMaghrib = nowDate.getHours() >= 18; const clock=document.querySelector('.topbar-calendar'); if(clock)clock.setAttribute('aria-label',`Waktu perangkat ${timeNode.textContent}, kalender Hijriah ${hijriNode.textContent}${isAfterMaghrib?' (setelah Maghrib)':''}`); }
function startTopbarClock(){
 updateTopbarClock();
 if(topbarClockTimer===null)topbarClockTimer=setInterval(updateTopbarClock,30000);
}
function shell(){
 tableOccurrences.clear();
 let u=user(),p=PAGES[state.page],activeTenant=tenant();
 if(!can(state.page))state.page=(u.role==='Muzakki'&&can('my-zis'))?'my-zis':'dashboard';
 if(!can(state.page))state.page='help';
 p=PAGES[state.page];
 const identityMarkup=window.__SIZISNUR_TENANT_BRAND_MARKUP&&activeTenant
  ?window.__SIZISNUR_TENANT_BRAND_MARKUP(activeTenant,'topbar')
  :`<b>${e(activeTenant?.name||'Belum memilih lembaga')}</b>`;
 const publicId=activeTenant?.publicCode||activeTenant?.id||'';
 const tenantArea=activeTenant?(db.areas||[]).find(item=>item.tenantId===activeTenant.id&&item.active!==false)?.name||activeTenant.daerah||activeTenant.areaName||'Daerah belum ditentukan':'';
 const tenantContext=activeTenant?`${publicId} · ${tenantArea}`:'Belum terhubung dengan lembaga';
 const userName=displayName(u);
 const initial=String(userName||u.name||'A').trim().charAt(0).toLocaleUpperCase('id-ID');
 return `<div class="shell">${nav()}<div class="workspace">
  <header class="topbar">
   <div class="topbar-left">
    <button class="btn sm mobile-menu" type="button" data-action="toggle-menu" aria-label="Buka navigasi">☰</button>
    <div class="topbar-heading">
     <div class="topbar-tenant-identity">${identityMarkup}</div>
     <div class="crumb" title="${e(tenantContext)}">${e(tenantContext)}</div>
     <h1>${e(p[0])}</h1>
    </div>
   </div>
   <div class="topbar-calendar" aria-label="Jam dan kalender Hijriah perangkat">
    <span class="topbar-calendar-mark" aria-hidden="true">☪</span>
    <span class="topbar-clock-block"><small>WAKTU PERANGKAT</small><time id="topbar-clock-time">--:--</time></span>
    <span class="topbar-calendar-divider" aria-hidden="true"></span>
    <span class="topbar-hijri-block"><small>KALENDER HIJRIAH</small><b id="topbar-clock-hijri">Memuat tanggal…</b></span>
   </div>
   <div class="top-actions">
    <div class="topbar-desktop-actions">
     <button class="btn sm" type="button" data-action="theme">◐ Tema</button>
     <button class="btn sm" type="button" data-action="public">◉ Publik</button>
     <span class="userpill">${profileAvatarMarkup(u)}<span>${e(userName)}<br><b>${e(u.role)}</b></span></span>
     <button class="btn sm danger" type="button" data-action="logout">⍈ Keluar</button>
    </div>
    <div class="topbar-account">
     <button class="account-chip" type="button" data-action="account-toggle" aria-haspopup="menu" aria-expanded="false" aria-label="Buka menu akun ${e(userName)}">
      ${profileAvatarMarkup(u)}<span>Akun</span><span class="account-chip-chevron" aria-hidden="true">⌄</span>
     </button>
     <div class="account-dropdown" role="menu" hidden>
      <div class="account-dropdown-identity">${profileAvatarMarkup(u)}<span><b>${e(userName)}</b><small>${e(u.role)}</small></span></div>
      <div class="account-dropdown-divider"></div>
      <button type="button" role="menuitem" data-action="theme"><span aria-hidden="true">◐</span> Tema tampilan</button>
      <button type="button" role="menuitem" data-action="public"><span aria-hidden="true">◉</span> Portal publik</button>
      <button type="button" role="menuitem" class="account-dropdown-logout" data-action="logout"><span aria-hidden="true">⍈</span> Keluar dari akun</button>
     </div>
    </div>
   </div>
  </header>
  <main class="content" id="main-content">${renderPage()}</main>
  <div class="app-footer">${e(DEMO_CAVEAT)}</div>
 </div></div><div id="modal-root"></div>`
}
function render(){document.body.classList.toggle('dark',localStorage.getItem(THEMEKEY)==='dark');document.body.classList.remove('nav-open');const root=document.getElementById('app');if(state.page==='public'){root.innerHTML=publicView(!!user())+'<div id="modal-root"></div>';renderModal();return}if(state.page==='landing'){root.innerHTML=landingView();return}if(!user()){if(session)logout();root.innerHTML=loginView();return}root.innerHTML=shell();startTopbarClock();renderModal();}
function renderPage(){try{switch(state.page){case'dashboard':return dashboard();case'tenant':return tenantPage();case'users':return usersPage();case'periods':return periodsPage();case'settings':return settingsPage();case'schedule':return schedulePage();case'muzakki':return '<div class="alert light">Modul Data Muzakki V5 sedang dimuat.</div>';case'transactions':return transactionsPage();case'deposits':return depositsPage();case'mustahik':return mustahikPage();case'allocation':return allocationPage();case'distribution':return distributionPage();case'reports':return reportsPage();case'workbook':return workbookPage();case'notifications':return notificationsPage();case'audit':return auditPage();case'help':return helpPage();default:return dashboard()}}catch(err){console.error(err);return `<div class="alert danger">Kesalahan tampilan: ${e(err.message)}</div>`}}
function transactionTotals(t){return {money:sum(t.lines.filter(x=>x.type==='uang'),'value'),rice:sum(t.lines.filter(x=>x.type==='beras'),'value')}}
function metrics(){let p=activePeriod()||scoped('periods')[0],t=scoped('transactions').filter(x=>x.periodId===p?.id&&!['batal','ditolak','expired','kedaluwarsa'].includes(x.status)),v=t.filter(x=>x.status==='terverifikasi'),a=scoped('allocations').filter(x=>x.periodId===p?.id&&x.status==='disetujui'),aLedger=a.filter(x=>x.source!=='workbook-1447'),aWorkbook=a.filter(x=>x.source==='workbook-1447'),d=scoped('distributions').filter(x=>x.periodId===p?.id&&x.status==='tersalurkan');return {p,t,v,a,aLedger,aWorkbook,d,received:sum(t,x=>transactionTotals(x).money),rice:sum(t,x=>transactionTotals(x).rice),verified:sum(v,x=>transactionTotals(x).money),verifiedRice:sum(v,x=>transactionTotals(x).rice),allocated:sum(a,x=>allocationMoney(x)),allocatedRice:sum(a,x=>allocationRice(x)),allocatedLedger:sum(aLedger,x=>allocationMoney(x)),allocatedRiceLedger:sum(aLedger,x=>allocationRice(x)),allocatedWorkbook:sum(aWorkbook,x=>allocationMoney(x)),allocatedRiceWorkbook:sum(aWorkbook,x=>allocationRice(x)),sent:sum(d,'money'),sentRice:sum(d,'rice'),jiwa:sum(t,'jiwa'),people:new Set(t.map(x=>x.personId)).size}}
function inactivePageFallback(label){return `<div class=\"alert light\">Tampilan ${e(label)} disediakan oleh modul V5. Muat ulang halaman aplikasi atau periksa pemuatan modul V5.</div>`}
function dashboard(){return inactivePageFallback('Ringkasan')}
function tenantPage(){return inactivePageFallback('Profil Lembaga')}
function accountDeletionRequestsPanel(){
 const requests=(db.accountDeletionRequests||[]).filter(item=>item.tenantId===tenantId()).slice().sort((a,b)=>String(b.requestedAt||'').localeCompare(String(a.requestedAt||'')));
 const rows=requests.map(request=>{
  const target=db.users.find(item=>item.id===request.userId&&item.tenantId===tenantId());
  const targetName=target?displayName(target):String(request.userName||'Akun tidak ditemukan');
  const status=tag(request.status||'menunggu');
  const actions=request.status==='menunggu'?`${btn('Setujui','user-deletion-approve','sm',`data-id="${e(request.id)}"`)} ${btn('Tolak','user-deletion-reject','sm danger',`data-id="${e(request.id)}"`)}`:'—';
  return [`${target?identityPeekMarkup(target,targetName):`<b>${e(targetName)}</b>`}<div class="tiny mono">${e(request.userId||'')}</div>`,e(request.role||target?.role||'—'),prettyDate(request.requestedAt),status,actions];
 });
 return `<section class="card account-deletion-requests"><div class="card-top"><div><h3>Persetujuan penghapusan akun Panitia</h3><p class="caption">Permintaan dari role selain Admin hanya dapat diputuskan oleh Admin Lembaga yang sama.</p></div><span class="tag info">${requests.filter(item=>item.status==='menunggu').length} menunggu</span></div>${rows.length?table(['Pemohon','Peran','Diajukan','Status','Tindakan'],rows):'<div class="empty-state">Belum ada permintaan penghapusan akun Panitia pada Lembaga ini.</div>'}<div class="alert light">Menyetujui permintaan akan menonaktifkan akses akun. Riwayat transaksi, shift, setoran, distribusi, dan audit terkait tetap dipertahankan agar relasi operasional tidak rusak. Karena belum ada backend, antrean persetujuan tersimpan di browser prototype yang sama dan tidak mengirim notifikasi otomatis.</div></section>`;
}
function hasPendingAccountDeletionRequest(target){
 return (db.accountDeletionRequests||[]).some(item=>item.userId===target?.id&&item.tenantId===target?.tenantId&&item.status==='menunggu');
}
function clearAccountProfilePhoto(target){
 if(!target)return;
 target.photoUrl='';
 const account=db.accounts?.find(item=>item.userId===target.id);
 if(account)account.photoUrl='';
}
function resolveAccountDeletionRequest(requestId,approve){
 check('users');assertRole(['Admin']);
 const request=(db.accountDeletionRequests||[]).find(item=>item.id===requestId&&item.tenantId===tenantId());
 if(!request||request.status!=='menunggu')throw Error('Permintaan tidak ditemukan atau sudah diputuskan.');
 const target=db.users.find(item=>item.id===request.userId&&item.tenantId===tenantId());
 if(!target||!['Operator','Amil','Bendahara','Relawan','Pengurus'].includes(target.role))throw Error('Target tidak valid. Hanya akun Panitia non-Admin pada Lembaga ini yang dapat diproses melalui antrean.');
 request.status=approve?'disetujui':'ditolak';request.decidedAt=now();request.decidedBy=user().id;
 if(approve){
  window.__SIZISNUR_CLOSE_AMIL_SHIFT_FOR_ACCOUNT?.(target,'account-deletion');
  clearAccountProfilePhoto(target);
  target.active=false;target.deletionStatus='deleted';target.deletedAt=request.decidedAt;target.deletedBy=user().id;
 }else{
  target.deletionRequestedAt=null;
 }
 aud('ACCOUNT_DELETION',`${approve?'Persetujuan':'Penolakan'} penghapusan akun ${displayName(target)} (${target.role}) · permintaan ${request.id}`);
 persist();state.modal=null;render();toast(approve?'Akun Panitia disetujui untuk dihapus dan aksesnya dinonaktifkan.':'Permintaan penghapusan akun ditolak. Akun tetap aktif.','success');
}
function usersPage(){
 const rows=scoped('users').filter(u=>u.role!=='Muzakki').map(u=>{
  const pending=hasPendingAccountDeletionRequest(u);
  const status=u.deletionStatus==='deleted'?'<span class="tag bad">akun dihapus</span>':pending?'<span class="tag warn">hapus menunggu</span>':tag(u.active?'aktif':'nonaktif');
  const actions=u.deletionStatus==='deleted'?'—':pending?'<span class="tag warn">proses penghapusan</span>':`${btn('Edit','user-edit','sm',`data-id="${u.id}"`)} ${u.id!==user().id?btn(u.active?'Nonaktifkan':'Aktifkan','user-toggle','sm',`data-id="${u.id}"`):''}`;
  return [`${identityPeekMarkup(u,displayName(u))}<div class="tiny mono">${e(u.id)}</div>`,e(u.email||'—'),e(u.phone||'Belum diisi'),tag(u.emailVerifiedAt?'terverifikasi':'belum diverifikasi'),tag(u.phoneVerifiedAt?'terverifikasi':'belum diverifikasi'),tag(u.role),status,actions];
 });
 return `${boxhead('Manajemen Akun & Role','Admin lembaga mengelola akun Panitia. Email dan nomor WhatsApp wajib diisi; identitas yang sama boleh memiliki role berbeda, tetapi tidak boleh terduplikasi pada role yang sama.',btn('Tambah pengguna','user-new','primary'))}<div class="alert light">Pencegahan duplikasi berlaku per Lembaga dan per role berdasarkan email atau nomor WhatsApp yang dinormalisasi. Nama bukan kunci unik. Jika dua orang berbeda memiliki nama sama, gunakan Nama panggilan / penanda agar mudah dibedakan. Kolom verifikasi menampilkan status kontak. Akun baru dan kontak yang berubah diverifikasi melalui satu kanal pilihan (email atau WhatsApp); nomor harus terdaftar di WhatsApp. SMS tidak didukung. Simulasi tidak mengirim pesan sungguhan.</div><div class="card">${table(['Pengguna','Email','Nomor WhatsApp','Verifikasi Email','Verifikasi WhatsApp','Peran','Status','Aksi'],rows)}</div>${accountDeletionRequestsPanel()}`;
}
function userModal(u){modal(u?'Edit akun':'Tambah pengguna',`<form data-form="user" data-id="${e(u?.id||'')}"><div class="grid-form">${fld('Nama lengkap *','name',u?.name||'','text','required autocomplete="name"')}${fld('Nama panggilan / penanda (opsional)','callName',u?.callName||'','text','autocomplete="nickname" placeholder="Contoh: Asyraf Operator"')}${fld('Nomor WhatsApp *','phone',u?.phone||'','tel','required autocomplete="tel"')}${fld('Alamat email *','email',u?.email||'','email','required autocomplete="email"')}${sel('Peran','role',ROLES.filter(r=>r!=='Muzakki').map(r=>[r,r]),u?.role&&u.role!=='Muzakki'?u.role:'Amil')}${fld(u?'Password baru (opsional)':'Password awal *','password','','password',u?'minlength="12" autocomplete="new-password"':'minlength="12" autocomplete="new-password" required')}${fld(u?'Ulangi password baru':'Ulangi password *','passwordConfirm','','password',u?'minlength="12" autocomplete="new-password"':'minlength="12" autocomplete="new-password" required')}</div><div class="alert light">Email dan nomor WhatsApp wajib diisi untuk identifikasi kontak. Email atau nomor WhatsApp yang sama boleh dipakai pada role berbeda, tetapi tidak boleh dipakai dua akun pada role yang sama dalam satu Lembaga. Nama bukan kunci unik; bila nama orang berbeda sama, isi Nama panggilan / penanda. Akun baru dan kontak yang diubah berstatus belum diverifikasi. Pemilik akun memilih satu kanal (email atau WhatsApp) saat login pertama atau setelah perubahan kontak. Nomor wajib sudah terdaftar di WhatsApp; nomor biasa yang tidak menggunakan WhatsApp tidak dapat diverifikasi. Email OTP tetap simulasi lokal. Verifikasi WhatsApp memakai Reverse OTP: pengguna mengirim kode dari halaman verifikasi melalui chat. Prototype ini belum memiliki backend/webhook GOWA aktif sehingga pesan tetap simulasi lokal. SMS tidak didukung sebagai kanal verifikasi.</div><div class="alert warn">Saat mengedit akun, kosongkan kedua kolom password jika tidak ingin menggantinya. Pemilik akun akan diminta memverifikasi kembali email atau nomor WhatsApp yang belum diverifikasi saat login berikutnya.</div>${frmBtn(u?'Simpan perubahan akun':'Buat akun panitia')}</form>`)}
function periodsPage(){const ps=scoped('periods');return `${boxhead('Periode Pengelolaan Zakat','Hanya satu periode aktif per lembaga. Arsip bersifat baca-saja secara konsep.',btn('Buat periode baru','period-new','primary'))}<div class="card">${table(['Periode','Dibuka','Ditutup','Status','Tindakan'],ps.map(p=>[`<b>${e(p.name)}</b> ${window.__SIZISNUR_PERIOD_BADGE?.(p)||''}<div class="tiny mono">${e(p.id)}</div>`,prettyDate(p.openedAt),prettyDate(p.closedAt),tag(p.status),p.status==='aktif'?btn('Tutup & arsipkan','period-close','sm danger',`data-id="${p.id}"`):p.status==='draf'?`${btn('Aktifkan','period-open','sm primary',`data-id="${p.id}"`)} ${periodDependencies(p).length?'<span class="muted tiny" title="Periode masih dipakai catatan operasional; penghapusan dapat memutus riwayat.">Terhubung data</span>':btn('Hapus draf','period-delete','sm danger',`data-id="${p.id}"`)}`:`<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px;"><div class="muted">Arsip historis</div><button type="button" class="btn sm primary" data-v5-action="period-archive-export" data-id="${e(p.id)}">Unduh arsip XLSX</button>`]))}</div></div><div class="alert warn">Penutupan akan ditolak apabila masih terdapat setoran belum diverifikasi atau rencana alokasi menunggu persetujuan. Data tetap tersimpan untuk pelacakan; penghapusan otomatis 5–6 tahun tidak dieksekusi di prototype.</div><p class="caption">Hanya periode berstatus Draf yang dapat dihapus. Draf yang sudah dipakai transaksi, setoran, alokasi, penyaluran, jadwal, tautan, atau catatan lain yang terhubung tidak dapat dihapus agar riwayat tidak terputus.</p>`}
function periodDependencies(period){const found=[];for(const [collection,records] of Object.entries(db)){if(collection==='periods'||!Array.isArray(records))continue;for(const record of records){if(!record||record.periodId!==period.id)continue;if(record.tenantId&&record.tenantId!==period.tenantId)continue;found.push({collection,id:record.id||'tanpa ID'})}}return found}
function periodDependencySummary(records){const labels={transactions:'transaksi',deposits:'setoran',allocations:'alokasi',distributions:'penyaluran',schedule:'jadwal',shiftSessions:'shift',publicIntakeLinks:'tautan publik',notifications:'notifikasi'};const counts={};records.forEach(item=>{const label=labels[item.collection]||item.collection;counts[label]=(counts[label]||0)+1});return Object.entries(counts).map(([label,count])=>`${count} ${label}`).join(', ')}
const RULE_CONFIG_FIELDS=[
 {key:'moneyRate',label:'Tarif fitrah / jiwa',format:v=>rup(v)},
 {key:'riceRate',label:'Beras fitrah / jiwa',format:v=>`${Number(v||0).toLocaleString('id-ID')} kg`},
 {key:'fidyahRate',label:'Tarif fidyah / hari',format:v=>rup(v)},
 {key:'kafaratMealRate',label:'Biaya makan kafarat / orang',format:v=>rup(v)},
 {key:'nisabGoldGram',label:'Nisab emas',format:v=>`${Number(v||0).toLocaleString('id-ID')} gram`},
 {key:'goldPricePerGram',label:'Harga emas acuan / gram',format:v=>rup(v)},
 {key:'professionNisabMonthly',label:'Nisab profesi / bulan',format:v=>rup(v)},
 {key:'zakatRate',label:'Kadar zakat maal/profesi',format:v=>`${Number(v||0).toLocaleString('id-ID')}%`},
 {key:'rounding',label:'Kelipatan pembulatan alokasi',format:v=>rup(v)},
 {key:'weights',label:'Bobot Fakir / Miskin / Mualaf',format:v=>`${v?.fakir??0}% / ${v?.miskin??0}% / ${v?.mualaf??0}%`},
 {key:'scoreThreshold',label:'Ambang skor fleksibel',format:v=>v==null?'Belum ditetapkan':String(v)},
 {key:'hijriDayOffset',label:'Koreksi hari Hijriah (lokal)',format:v=>{const n=Number(v??-1);return n===0?'0 hari (sesuai global)':`${n>0?'+':''}${n} hari`}},
 {key:'source',label:'Sumber / keputusan aturan',format:v=>String(v||'—')},
 {key:'regionalSk',label:'SK wilayah terbaru',format:v=>String(v||'Belum dicantumkan')},
];
function cloneRuleSnapshot(value){return {...value,weights:{...(value?.weights||{fakir:50,miskin:35,mualaf:15})}}}
function ruleSnapshot(r){return {moneyRate:num(r.moneyRate),riceRate:num(r.riceRate),fidyahRate:num(r.fidyahRate??65000),kafaratMealRate:num(r.kafaratMealRate??r.kafaratRate??0),kafaratRate:num(r.kafaratMealRate??r.kafaratRate??0),nisabGoldGram:num(r.nisabGoldGram??85),goldPricePerGram:num(r.goldPricePerGram??1078608.56),professionNisabMonthly:num(r.professionNisabMonthly??7640144),zakatRate:num(r.zakatRate??2.5),rounding:num(r.rounding||1000),weights:{...(r.weights||{fakir:50,miskin:35,mualaf:15})},scoreThreshold:r.scoreThreshold==null||r.scoreThreshold===''?null:num(r.scoreThreshold),hijriDayOffset:Number.isInteger(Number(r.hijriDayOffset))?Number(r.hijriDayOffset):-1,source:String(r.source||''),regionalSk:String(r.regionalSk||'')}}
function ensureRuleHistory(){
 if(!Array.isArray(db.ruleHistory))db.ruleHistory=[];
 let changed=false;
 for(const r of db.rules||[]){
  if(!r.weights)r.weights={fakir:50,miskin:35,mualaf:15};
  if(r.regionalSk==null)r.regionalSk='';
  const active=db.ruleHistory.find(item=>item.id===r.historyId&&item.tenantId===r.tenantId);
  if(!active){
   const version=Math.max(0,...db.ruleHistory.filter(item=>item.tenantId===r.tenantId).map(item=>Number(item.version)||0))+1;
   const record={id:id('RH'),tenantId:r.tenantId,version,action:'baseline',basedOnHistoryId:null,appliedAt:r.updatedAt||null,capturedAt:now(),appliedBy:r.updatedBy||null,summary:'Snapshot konfigurasi aktif saat pencatatan riwayat tarif diaktifkan.',rules:ruleSnapshot(r)};
   db.ruleHistory.push(record);r.historyId=record.id;r.version=version;changed=true;
  }else if(!r.version){r.version=active.version||1;changed=true}
 }
 if(changed)persist();
}
function ruleHistoryForTenant(){ensureRuleHistory();return db.ruleHistory.filter(item=>item.tenantId===tenantId()).sort((a,b)=>Number(b.version||0)-Number(a.version||0)||String(b.appliedAt||'').localeCompare(String(a.appliedAt||'')))}
function ruleConfigChanges(before,after){return RULE_CONFIG_FIELDS.filter(field=>JSON.stringify(before?.[field.key]??null)!==JSON.stringify(after?.[field.key]??null)).map(field=>({label:field.label,before:field.format(before?.[field.key]),after:field.format(after?.[field.key]),key:field.key}))}
function ruleHistoryListModal(){
 const current=rule(),rows=ruleHistoryForTenant();
 const content=rows.length?`<div class="rule-history-list">${rows.map(item=>`<article class="rule-history-item"><div class="rule-history-item-head"><div><b>Versi ${e(item.version||'—')}</b><small>${e(item.action==='baseline'?'Snapshot konfigurasi awal':item.action==='replikasi'?'Replikasi sebagai kebijakan baru':'Perubahan tarif & parameter')} · ${e(prettyDate(item.action==='baseline'?(item.capturedAt||item.appliedAt):item.appliedAt))}</small></div>${item.id===current?.historyId?'<span class="tag ok">Sedang digunakan</span>':'<span class="tag">Riwayat</span>'}</div><p><b>Sumber:</b> ${e(item.rules?.source||'Belum dicantumkan')}</p><p><b>SK wilayah:</b> ${e(item.rules?.regionalSk||'Belum dicantumkan')}</p><div class="actions">${btn('Lihat detail','rule-history-detail','sm',`data-id="${e(item.id)}"`)}</div></article>`).join('')}</div>`:'<div class="empty">Belum ada riwayat tarif untuk lembaga ini.</div>';
 modal('Riwayat Tarif & Parameter Lembaga',`<div class="alert light">Riwayat hanya milik lembaga aktif. Setiap penyimpanan membuat versi baru; versi sebelumnya tidak ditimpa. Pada database lama yang belum menyimpan riwayat, <b>Snapshot konfigurasi awal</b> merekam nilai aktif saat fitur ini pertama kali dibuka. Kebijakan sebelum snapshot tersebut tidak dapat direkonstruksi dari database lama.</div>${content}`,true);
}
function ruleHistoryDetailModal(historyId){
 const item=ruleHistoryForTenant().find(entry=>entry.id===historyId);if(!item)throw Error('Riwayat tarif tidak ditemukan pada lembaga aktif.');
 const values=cloneRuleSnapshot(item.rules||{});
 const detailRows=RULE_CONFIG_FIELDS.map(field=>[field.label,e(field.format(values[field.key]))]);
 const isBaseline=item.action==='baseline',recordedAt=isBaseline?(item.capturedAt||item.appliedAt):item.appliedAt;
 modal(`Detail Riwayat Tarif · Versi ${item.version||'—'}`,`<div class="mini-list"><div class="mini-item"><span>Status versi</span><b>${item.id===rule()?.historyId?'Sedang digunakan':'Riwayat sebelumnya'}</b></div><div class="mini-item"><span>${isBaseline?'Snapshot dicatat':'Waktu diterapkan'}</span><b>${e(prettyDate(recordedAt))}</b></div><div class="mini-item"><span>${isBaseline?'Pelaku penerapan sebelumnya':'Diterapkan oleh'}</span><b>${e(item.appliedBy||(isBaseline?'Tidak tercatat pada database lama':'—'))}</b></div>${isBaseline&&item.appliedAt?`<div class="mini-item"><span>Waktu pembaruan lama (bila tercatat)</span><b>${e(prettyDate(item.appliedAt))}</b></div>`:''}<div class="mini-item"><span>Jenis perubahan</span><b>${e(item.action||'—')}</b></div></div>${table(['Parameter','Nilai'],detailRows)}<div class="alert warn">Replikasi hanya menyalin nilai versi ini ke formulir ubah. Sistem aktif tidak berubah sebelum Anda menyimpan dan mengonfirmasi kebijakan baru.</div><div class="form-actions">${btn('Kembali ke riwayat','rule-history','sm')} ${btn('Replikasi versi ini','rule-history-replay','primary',`data-id="${e(item.id)}"`)}</div>`,true);
}
function ruleReplayConfirmModal(historyId){
 const item=ruleHistoryForTenant().find(entry=>entry.id===historyId);if(!item)throw Error('Riwayat tarif tidak ditemukan pada lembaga aktif.');
 modal(`Konfirmasi Replikasi · Versi ${item.version||'—'}`,`<div class="alert warn"><b>Belum ada perubahan yang diterapkan.</b> Nilai dari riwayat akan disalin ke formulir sebagai rancangan kebijakan baru. Versi lama tetap disimpan.</div><div class="mini-list"><div class="mini-item"><span>Versi sumber</span><b>${e(item.version||'—')}</b></div><div class="mini-item"><span>Sumber aturan saat itu</span><b>${e(item.rules?.source||'Belum dicantumkan')}</b></div><div class="mini-item"><span>SK wilayah saat itu</span><b>${e(item.rules?.regionalSk||'Belum dicantumkan')}</b></div></div><div class="alert light">Sebelum dapat disimpan, Anda wajib memperbarui <b>Sumber/keputusan aturan</b> dan <b>SK wilayah terbaru</b>. Kedua keterangan harus berbeda dari versi sumber agar replikasi menjadi kebijakan baru, bukan menimpa atau mengaktifkan ulang catatan lama.</div><div class="form-actions">${btn('Batal','close-modal','sm')} ${btn('Lanjutkan ke formulir ubah','confirm-rule-replay','primary',`data-id="${e(item.id)}"`)}</div>`,true);
}
function requestRuleSave(data){
 check('settings');assertRole(['Admin']);const current=rule();if(!current)throw Error('Konfigurasi tarif lembaga tidak ditemukan.');
 const weights={fakir:num(data.fakir),miskin:num(data.miskin),mualaf:num(data.mualaf)};
 if(Object.values(weights).some(value=>value<0||value>100)||sum(Object.values(weights).map(value=>({value})),'value')!==100)throw Error('Bobot Fakir, Miskin, dan Mualaf harus berada pada rentang 0–100% dan berjumlah tepat 100%.');
 const hijriDayOffset = Number(data.hijriDayOffset ?? -1);if (![-2, -1, 0, 1, 2].includes(hijriDayOffset)){throw Error('Koreksi hari Hijriah harus berada di antara -2 sampai +2 hari.');}
 const candidate={moneyRate:num(data.moneyRate),riceRate:num(data.riceRate),fidyahRate:num(data.fidyahRate),kafaratMealRate:num(data.kafaratMealRate),kafaratRate:num(data.kafaratMealRate),nisabGoldGram:num(data.nisabGoldGram),goldPricePerGram:num(data.goldPricePerGram),professionNisabMonthly:num(data.professionNisabMonthly),zakatRate:num(data.zakatRate),rounding:num(data.rounding),weights,scoreThreshold:String(data.scoreThreshold??'').trim()?num(data.scoreThreshold):null,hijriDayOffset,source:String(data.source||'').trim(),regionalSk:String(data.regionalSk||'').trim()};
 const numericValues=[candidate.moneyRate,candidate.riceRate,candidate.fidyahRate,candidate.kafaratMealRate,candidate.nisabGoldGram,candidate.goldPricePerGram,candidate.professionNisabMonthly,candidate.zakatRate,candidate.rounding,...Object.values(weights),...(candidate.scoreThreshold===null?[]:[candidate.scoreThreshold])];
 if(numericValues.some(value=>!Number.isFinite(value))||candidate.moneyRate<=0||candidate.riceRate<=0||candidate.fidyahRate<=0||candidate.nisabGoldGram<=0||candidate.goldPricePerGram<=0||candidate.professionNisabMonthly<=0||candidate.zakatRate<=0||candidate.zakatRate>100||candidate.kafaratMealRate<0||candidate.rounding<=0||(candidate.scoreThreshold!==null&&candidate.scoreThreshold<0))throw Error('Tarif, nisab, kadar zakat, ambang skor, dan kelipatan pembulatan harus bernilai valid.');
 if(!candidate.source)throw Error('Sumber/keputusan aturan wajib diisi.');
 if(!candidate.regionalSk)throw Error('SK wilayah terbaru wajib dicantumkan.');
 const replaySource=state.ruleReplaySourceId?ruleHistoryForTenant().find(item=>item.id===state.ruleReplaySourceId):null;
 if(state.ruleReplaySourceId&&!replaySource)throw Error('Versi sumber replikasi tidak lagi tersedia. Buka kembali riwayat tarif.');
 if(replaySource&&(candidate.source===String(replaySource.rules?.source||'').trim()||candidate.regionalSk===String(replaySource.rules?.regionalSk||'').trim()))throw Error('Saat mereplikasi, Sumber/keputusan aturan dan SK wilayah terbaru wajib sama-sama diperbarui dari versi sumber.');
 const before=ruleSnapshot(current),changes=ruleConfigChanges(before,candidate);
 if(!changes.length)throw Error('Tidak ada perubahan tarif atau parameter untuk disimpan.');
 state.ruleDraft=cloneRuleSnapshot(candidate);state.pendingRuleUpdate={tenantId:tenantId(),baseHistoryId:current.historyId||null,replaySourceId:state.ruleReplaySourceId||null,values:cloneRuleSnapshot(candidate)};
 const rows=changes.map(change=>[e(change.label),e(change.before),e(change.after)]);
 modal('Konfirmasi Perubahan Tarif & Parameter',`<div class="alert warn"><b>Periksa perubahan sebelum diterapkan.</b> Setelah dikonfirmasi, versi baru menjadi acuan perhitungan berikutnya pada lembaga ini.</div>${table(['Parameter','Nilai saat ini','Nilai yang akan diterapkan'],rows)}<div class="alert light">Konfirmasi ini tidak menghitung ulang atau mengubah transaksi, setoran, persetujuan alokasi, maupun laporan historis. Riwayat versi lama tetap tersimpan. ${replaySource?'Versi ini dibuat melalui replikasi riwayat dan dicatat sebagai kebijakan baru.':''}</div><div class="form-actions">${btn('Kembali mengubah','cancel-rule-save','sm')} ${btn('Konfirmasi & terapkan tarif','confirm-rule-save','primary')}</div>`,true);
}
function applyPendingRuleUpdate(){
 const pending=state.pendingRuleUpdate;if(!pending)throw Error('Tidak ada perubahan tarif yang menunggu konfirmasi.');
 if(pending.tenantId!==tenantId())throw Error('Lembaga aktif berubah. Muat ulang halaman sebelum menerapkan tarif.');
 const current=rule();if(!current||((current.historyId||null)!==pending.baseHistoryId))throw Error('Konfigurasi tarif berubah dari sesi lain. Buka ulang halaman dan periksa versi terbaru.');
 const values=cloneRuleSnapshot(pending.values),changes=ruleConfigChanges(ruleSnapshot(current),values);if(!changes.length)throw Error('Tidak ada perubahan yang dapat diterapkan.');
 let sourceHistory=null;if(pending.replaySourceId){sourceHistory=ruleHistoryForTenant().find(item=>item.id===pending.replaySourceId);if(!sourceHistory)throw Error('Versi sumber replikasi tidak ditemukan.');if(values.source===String(sourceHistory.rules?.source||'').trim()||values.regionalSk===String(sourceHistory.rules?.regionalSk||'').trim())throw Error('Sumber/keputusan aturan dan SK wilayah terbaru wajib sama-sama diperbarui.');}
 const version=Math.max(0,...ruleHistoryForTenant().map(item=>Number(item.version)||0))+1,appliedAt=now(),history={id:id('RH'),tenantId:tenantId(),version,action:sourceHistory?'replikasi':'perubahan',basedOnHistoryId:sourceHistory?.id||null,previousHistoryId:current.historyId||null,appliedAt,appliedBy:user()?.name||'Admin lembaga',summary:`${changes.length} parameter diperbarui`,changes:changes.map(change=>({key:change.key,label:change.label,before:change.before,after:change.after})),rules:cloneRuleSnapshot(values)};
 db.ruleHistory.push(history);Object.assign(current,cloneRuleSnapshot(values),{version,historyId:history.id,updatedAt:appliedAt,updatedBy:user()?.id||null});
 state.pendingRuleUpdate=null;state.ruleDraft=null;state.ruleEditMode=false;state.ruleReplaySourceId=null;
 aud('ATURAN',`Terapkan kebijakan tarif versi ${version} (${history.action}); ${changes.length} perubahan`);
}
function settingsPage(){
 const r=rule();if(!r)return '<div class="alert warn">Konfigurasi tarif untuk lembaga aktif belum tersedia.</div>';
 ensureRuleHistory();const editing=!!state.ruleEditMode,active=ruleSnapshot(r),values=state.ruleDraft?cloneRuleSnapshot(state.ruleDraft):active,disabled=editing?'':'disabled';
 const idr=v=>Math.round(Number(v||0)).toLocaleString('id-ID'),version=r.version||1;
 const editButton=editing?btn('Batalkan perubahan','cancel-rule-edit','sm'):btn('Ubah','edit-rules','sm primary');
 const editNotice=editing?`<div class="alert warn">Mode ubah aktif. Nilai pada formulir ini masih berupa rancangan dan belum mengubah tarif aktif. Sistem tetap memakai versi ${e(version)} sampai penyimpanan dikonfirmasi.</div>`:`<div class="alert light">Tampilan awal bersifat <b>read-only</b>. Tekan <b>Ubah</b> untuk membuka input. Perubahan baru diterapkan setelah tombol simpan dan konfirmasi akhir diselesaikan.</div>`;
 return `${boxhead('Tarif & Konfigurasi Perhitungan','Seluruh tarif perhitungan zakat dikelola terpisah untuk setiap lembaga. Perubahan berlaku pada perhitungan baru dan tidak mengubah transaksi historis.',btn('Riwayat','rule-history','sm'))}<div class="two-col"><section class="card"><div class="card-top"><div><h3>Tarif kewajiban dan parameter syariah</h3><p class="caption">Versi aktif: ${e(version)} · Terakhir diterapkan: ${e(prettyDate(r.updatedAt))}</p></div><div class="actions">${editButton}</div></div>${editNotice}<form data-form="rules"><div class="grid-form">${fld('Tarif zakat fitrah / jiwa (Rp)','moneyRate',idr(values.moneyRate),'text',`inputmode="numeric" data-format="idr" min="1" required ${disabled}`)}${fld('Beras zakat fitrah / jiwa (kg)','riceRate',values.riceRate,'number',`min="0.1" step="0.1" required ${disabled}`)}${fld('Tarif fidyah / hari puasa (Rp)','fidyahRate',idr(values.fidyahRate),'text',`inputmode="numeric" data-format="idr" min="1" required ${disabled}`)}${fld('Biaya makan kafarat / orang (Rp)','kafaratMealRate',idr(values.kafaratMealRate),'text',`inputmode="numeric" data-format="idr" min="0" required ${disabled}`)}${fld('Nisab emas (gram)','nisabGoldGram',values.nisabGoldGram,'number',`min="1" step="0.1" required ${disabled}`)}${fld('Harga emas acuan / gram untuk maal (Rp)','goldPricePerGram',idr(values.goldPricePerGram),'text',`inputmode="numeric" data-format="idr" min="1" required ${disabled}`)}${fld('Nisab zakat profesi bulanan (Rp)','professionNisabMonthly',idr(values.professionNisabMonthly),'text',`inputmode="numeric" data-format="idr" min="1" required ${disabled}`)}${fld('Kadar zakat maal/profesi (%)','zakatRate',values.zakatRate,'number',`min="0.1" max="100" step="0.1" required ${disabled}`)}${sel('Kelipatan pembulatan alokasi (Rp)','rounding',[[1000,'Rp 1.000'],[10000,'Rp 10.000'],[50000,'Rp 50.000'],[100000,'Rp 100.000']],values.rounding,disabled)}${fld('Bobot fakir (%)','fakir',values.weights.fakir,'number',`min="0" max="100" required ${disabled}`)}${fld('Bobot miskin (%)','miskin',values.weights.miskin,'number',`min="0" max="100" required ${disabled}`)}${fld('Bobot mualaf & asnaf lainnya (%)','mualaf',values.weights.mualaf,'number',`min="0" max="100" required ${disabled}`)}${fld('Ambang skor fleksibel','scoreThreshold',values.scoreThreshold??'','number',`min="0" placeholder="Belum disahkan" ${disabled}`)}${sel('Koreksi hari kalender Hijriah','hijriDayOffset',[['-2','-2 hari'],['-1','-1 hari (standar Kemenag / lokal)'],['0','0 hari (sesuai kalender global)'],['1','+1 hari'],['2','+2 hari']],values.hijriDayOffset??-1,disabled)}${textarea('Sumber/keputusan aturan (wajib diperbarui saat replikasi)','source',values.source,`required ${disabled} placeholder="Cantumkan sumber, keputusan, atau dasar aturan terbaru."`)}${textarea('SK wilayah terbaru (nomor, tahun, dan cakupan)','regionalSk',values.regionalSk,`required ${disabled} placeholder="Cantumkan nomor/tahun SK wilayah yang menjadi dasar kebijakan ini."`)}</div><div class="alert light">Zakat maal memakai nisab 85 gram emas dan syarat haul satu tahun untuk harta yang mensyaratkannya. Zakat profesi memakai nisab penghasilan bulanan yang dapat diatur terpisah; mode tahunan mengalikan nilai nisab bulanan dengan 12. Fidyah memakai tarif per hari. Kafarat bergantung pada jenis pelanggaran dan tahapan syariat; biaya makan di sini hanya parameter konversi nilai yang harus disahkan pengelola dan pembimbing agama.</div>${editing?frmBtn('Simpan tarif dan parameter lembaga'):''}</form></section><section class="card"><h3>Catatan penerapan</h3><div class="alert warn">Nilai rujukan awal periode 1447 H/2026 M pada prototype adalah fitrah Rp50.000 atau 2,5 kg per jiwa dan fidyah Rp65.000 per hari. Tarif fitrah lembaga yang sudah ada tidak ditimpa otomatis. Harga emas bawaan hanya bersifat nilai awal dan bukan harga pasar terkini. Admin wajib memperbaruinya sesuai rujukan harga serta ketetapan lembaga sebelum hasil perhitungan maal digunakan.</div><div class="mini-list"><div class="mini-item"><span>Nisab tahunan</span><b>${(Number(active.nisabGoldGram??85)*Number(active.goldPricePerGram??1078608.56)).toLocaleString('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0})}</b></div><div class="mini-item"><span>Nisab profesi / bulan</span><b>${Number(active.professionNisabMonthly??7640144).toLocaleString('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0})}</b></div><div class="mini-item"><span>Kadar zakat maal/profesi</span><b>${active.zakatRate??2.5}%</b></div><div class="mini-item"><span>Tarif kafarat / orang</span><b>${rup(active.kafaratMealRate)}</b></div></div><p class="caption">Rumus digital adalah alat bantu estimasi, bukan penetapan hukum untuk semua kasus. Jenis kafarat, haul, harta yang wajib dizakati, dan cara penunaian harus diperiksa sesuai fatwa/keputusan yang berlaku.</p><p class="caption">Bobot alokasi fleksibel: ${active.weights.fakir+active.weights.miskin+active.weights.mualaf}%. Formula workbook tetap memakai batas >360 = Fakir dan >240 = Miskin; perubahan tarif tidak mengubah hasil workbook historis.</p></section></div>`;
}
function schedulePage(){return inactivePageFallback('Pelacakan Shift Amil')}
function transactionsPage(){return inactivePageFallback('Penerimaan Zakat')}
function depositsPage(){return inactivePageFallback('Bendahara & Setoran')}
const housingPts={'KOST':100,'KONTRAKAN':75,'MENUMPANG':50,'MILIK SENDIRI':25};
const housingOptions=[['KOST','Kost'],['KONTRAKAN','Kontrakan'],['MENUMPANG','Menumpang'],['MILIK SENDIRI','Milik sendiri']];
const depPts=v=>{const x=String(v??'').trim().toUpperCase();if(x==='4 ATAU LEBIH')return 100;const n=Number(x);return n===1?25:n===2?50:n===3?75:0};
const incomeBandPts={'NOL':100,'<1 JUTA':80,'1-2 JUTA':60,'2-3 JUTA':40,'3-4 JUTA':20,'4-5 JUTA':0,'>5 JUTA':0};
const workbookMaritalPts={'MENIKAH':25,'TIDAK MENIKAH':50,'CERAI HIDUP':75,'CERAI MATI':100};
const maritalOptions=[['MENIKAH','Menikah'],['TIDAK MENIKAH','Tidak menikah'],['CERAI HIDUP','Cerai hidup'],['CERAI MATI','Cerai mati']];
function scoreMustahik(v){
 const region=String(v.region??'').trim();
 const p1=window.__SIZISNUR_SCORE_MUSTAHIK_REGION?window.__SIZISNUR_SCORE_MUSTAHIK_REGION(region,tenantId()):(!region?0:(region.trim().toLowerCase()==='non rw 10'?50:100));
 const p2=housingPts[String(v.housing||'').trim().toUpperCase()]??0,p3=workbookMaritalPts[String(v.marital||'').trim().toUpperCase()]??0;
 const band=String(v.incomeBand||'').trim().toUpperCase();
 const p4=incomeBandPts[band]??0,p5=depPts(v.dependents);
 return p1+p2+p3+p4+p5;
}
const MUSTAHIK_ASNAF_ROUTES=['MUALAF','IBNU SABIL','FISABILILLAH','GHARIMIN','RIQAB','AMIL'];
function normalizeMustahikAsnafRoute(route){if(route===true)return'MUALAF';const q=String(route??'').trim().toUpperCase();return MUSTAHIK_ASNAF_ROUTES.includes(q)?q:''}
function classifyMustahik(score,asnafRoute){
 const p=score===0?'':score>360?'FAKIR':score>240?'MISKIN':'CUKUP LAYAK';
 const q=normalizeMustahikAsnafRoute(asnafRoute);
 // The score-based Fakir/Miskin result takes precedence over an optional
 // Q route. Q is only eligible after the F/M path has returned CUKUP LAYAK.
 let r='';
 if(p==='FAKIR'||p==='MISKIN')r=p;
 else if(p==='CUKUP LAYAK')r=q||'CUKUP LAYAK';
 return {jalurFM:p,finalStatus:r};
}
const MUSTAHIK_INCOME_RANGES=Object.freeze({
 'NOL':{min:0,max:0,label:'Rp 0'},
 '<1 JUTA':{min:1,max:999999,label:'Rp 1–999.999'},
 '1-2 JUTA':{min:1000000,max:1999999,label:'Rp 1.000.000–1.999.999'},
 '2-3 JUTA':{min:2000000,max:2999999,label:'Rp 2.000.000–2.999.999'},
 '3-4 JUTA':{min:3000000,max:3999999,label:'Rp 3.000.000–3.999.999'},
 '4-5 JUTA':{min:4000000,max:5000000,label:'Rp 4.000.000–5.000.000'},
 '>5 JUTA':{min:5000001,max:null,label:'di atas Rp 5.000.000'},
});
function validateMustahikIncome(income,incomeBand){
 const raw=String(income??'').trim();
 if(!raw)return {valid:true,value:null,message:''};
 const digits=raw.replace(/\D/g,'');
 if(!digits)return {valid:false,value:null,message:'Nominal penghasilan harus berupa angka rupiah yang valid.'};
 const value=Number(digits),band=String(incomeBand??'').trim().toUpperCase(),range=MUSTAHIK_INCOME_RANGES[band];
 if(!Number.isSafeInteger(value))return {valid:false,value:null,message:'Nominal penghasilan harus berupa angka rupiah yang valid.'};
 if(!range)return {valid:false,value,message:'Pilih Penghasilan rata-rata / bulan (kolom L) sebelum mengisi nominal penghasilan.'};
 if(value<range.min||(range.max!==null&&value>range.max))return {valid:false,value,message:`Nominal penghasilan harus berada pada rentang ${range.label} sesuai kategori ${band}.`};
 return {valid:true,value,message:`Nominal sesuai kategori ${band} (${range.label}).`};
}
function allocationMoney(a){return sum(a.items||[],'money')+num(a.balanceMoney)}
function allocationRice(a){return sum(a.items||[],'rice')+num(a.balanceRiceKg)}
function mustahikPage(){return inactivePageFallback('Mustahik & Survei')}
function updateMustahikScorePreview(){
 const f=document.querySelector('[data-form="mustahik"]');if(!f)return;
 const d=getForm(f),route=normalizeMustahikAsnafRoute(d.asnafRoute),score=scoreMustahik(d),classification=classifyMustahik(score,route);
 const el=document.getElementById('mustahik-score-preview');if(!el)return;
 el.innerHTML=`<b>Skor sementara: ${score} / 500</b><br>Jalur F/M (P): ${e(classification.jalurFM||'Kosong')} · Jalur Asnaf lain (Q): ${e(route||'Kosong')} · Final status (R): <b>${e(classification.finalStatus||'Kosong')}</b>`;
}
function updateMustahikDomicilePreview(){
 const f=document.querySelector('[data-form="mustahik"]');if(!f)return;
 const info=window.__SIZISNUR_MUSTAHIK_DOMICILE_INFO?.(f.elements.region?.value||'',tenantId());
 const defaults={status:'Belum ditentukan',rw:'—',rt:'—'};
 const values=info?{status:info.statusLabel,rw:info.rwLabel,rt:info.rtLabel}:defaults;
 for(const [key,value] of Object.entries({status:values.status||defaults.status,rw:values.rw||defaults.rw,rt:values.rt||defaults.rt})){
  const target=document.querySelector(`[data-mustahik-domicile="${key}"]`);if(target)target.textContent=value;
 }
 const warning=document.getElementById('mustahik-domicile-warning');
 if(warning){warning.hidden=!!values.valid||!f.elements.region?.value;warning.textContent=values.valid?'':(values.message||'Wilayah lama belum dapat dicocokkan dengan Master Wilayah. Pilih ulang kolom H.');}
}
function updateMustahikIncomeGuide(){
 const f=document.querySelector('[data-form="mustahik"]');if(!f)return;
 const result=validateMustahikIncome(f.elements.income?.value||'',f.elements.incomeBand?.value||'');
 const guide=document.getElementById('mustahik-income-guide');
 if(!guide)return;
 const band=String(f.elements.incomeBand?.value||'').trim().toUpperCase();
 const range=MUSTAHIK_INCOME_RANGES[band];
 guide.textContent=result.message||(range?`Rentang yang diperbolehkan: ${range.label}.`:'Pilih kategori kolom L; nominal boleh dikosongkan.');
 guide.classList.toggle('field-error',!result.valid);
}
function mustahikModal(m){
 let p=m?person(m.personId):null;
 const bands=['NOL','<1 JUTA','1-2 JUTA','2-3 JUTA','3-4 JUTA','4-5 JUTA','>5 JUTA'];
 const asnafOptions=[['','Tidak melalui jalur asnaf lain'],...MUSTAHIK_ASNAF_ROUTES.map(x=>[x,x])];
 const regionField=window.__SIZISNUR_MUSTAHIK_REGION_FIELD?window.__SIZISNUR_MUSTAHIK_REGION_FIELD(m,tenantId()):sel('Wilayah penilaian (kolom H)','region',[['','Kosong (skor 0)']],m?.region||'');
 const domicileInfo=window.__SIZISNUR_MUSTAHIK_DOMICILE_INFO?.(m?.region||'',tenantId())||{statusLabel:'Belum ditentukan',rwLabel:'—',rtLabel:'—',valid:true};
 const domicileSummary=`<div class="field"><label>Status domisili · mengikuti kolom H</label><div class="readonly-value" data-mustahik-domicile="status">${e(domicileInfo.statusLabel||'Belum ditentukan')}</div></div><div class="field"><label>RW · mengikuti kolom H</label><div class="readonly-value" data-mustahik-domicile="rw">${e(domicileInfo.rwLabel||'—')}</div></div><div class="field"><label>RT · mengikuti kolom H</label><div class="readonly-value" data-mustahik-domicile="rt">${e(domicileInfo.rtLabel||'—')}</div></div>`;
 const incomeValue=m&&Number(m.income)>0?Math.round(Number(m.income)).toLocaleString('id-ID'):(m?.incomeBand==='NOL'?'0':'');
 const incomeField=fld('Nominal penghasilan (catatan tambahan)','income',incomeValue,'text','inputmode="numeric" data-format="idr" min="0"').replace('</div>','<small id="mustahik-income-guide" class="caption"></small></div>');
 const awalMualafField=fld('Awal Mualaf (form survey)','awalMualaf',m?.awalMualaf||'','text').replace('<div class="field">','<div class="field" id="mustahik-awal-mualaf-field">');
 const currentRoute=normalizeMustahikAsnafRoute(m?.asnafRoute||(m?.mualafRoute?'MUALAF':''));
 const isEdit=!!m;
 const registrationPreview=m?.registrationId||nextMustahikRegistrationId(tenantId(),now());
 const registrationField=fld('ID Pendaftaran','registrationId',registrationPreview,'text','readonly aria-readonly=\"true\" class=\"mono\"').replace('</div>','<small class=\"caption\">Format DDMMYY + nomor urut empat digit; otomatis dan tidak dapat diubah.</small></div>');
 modal(isEdit?'Edit survei calon mustahik':'Survei calon mustahik',`<form data-form="mustahik" data-id="${e(m?.id||'')}"><div class="grid-form cols3">${registrationField}${fld('Nama lengkap *','name',p?.name||'','text','required')}${fld('Nomor HP','phone',p?.phone||'','tel')}${fld('NIK','nik',p?.nik||'','text','inputmode="numeric" pattern="[0-9]{16}" maxlength="16" placeholder="16 digit angka NIK"')}${fld('Tempat lahir','birthPlace',p?.birthPlace||'','text')}${fld('Tanggal lahir','birthDate',p?.birthDate||'','date')}${fld('Alamat lengkap *','address',p?.address||'','text','required')}${regionField}${domicileSummary}${fld('Pekerjaan (kolom K)','job',m?.job||'','text')}${sel('Penghasilan rata-rata / bulan (kolom L)','incomeBand',[['','Belum diisi (skor 0)'],...bands.map(x=>[x,x])],m?.incomeBand||'')}${incomeField}${sel('Jumlah tanggungan (kolom M)','dependents',[['','Belum diisi (skor 0)'],['1','1'],['2','2'],['3','3'],['4 ATAU LEBIH','4 atau lebih']],m?.dependents??'')}${sel('Tempat tinggal (kolom I)','housing',housingOptions,m?.housing||'KONTRAKAN')}${sel('Status pernikahan (kolom J)','marital',maritalOptions,m?.marital||'MENIKAH')}${sel('Jalur Asnaf lain (kolom Q)','asnafRoute',asnafOptions,currentRoute)}${awalMualafField}${sel('Status verifikasi','status',['calon','terverifikasi','ditolak'],m?.status||'calon')}</div>${textarea('Catatan survei / justifikasi (kolom S)','surveyNote',m?.surveyNote||'')}<div class="alert light">Kolom H menjadi satu-satunya sumber wilayah penilaian sekaligus domisili. Status domisili, RW, dan RT di atas mengikuti pilihan H secara otomatis dan tidak dapat diubah terpisah.</div><div id="mustahik-domicile-warning" class="alert warn" hidden></div><div class="alert warn">Skor mengikuti bobot formula mayoritas baris 8+ pada workbook. Kategori 4–5 JUTA tetap bernilai 0 sesuai formula sumber; jangan mengubah bobot ini tanpa persetujuan pengelola. Tanggungan harus dipilih sebagai 1, 2, 3, atau teks 4 ATAU LEBIH. Awal Mualaf hanya relevan saat jalur Q adalah MUALAF.</div><div id="mustahik-score-preview" class="alert light">Skor akan dihitung dari lima faktor saat data disimpan.</div>${frmBtn(isEdit?'Simpan perubahan survei':'Simpan hasil survei')}</form>`,true);
 const f=document.querySelector('[data-form="mustahik"]');
 if(f){
  const toggleAwalMualaf=()=>{const field=document.getElementById('mustahik-awal-mualaf-field');if(field)field.hidden=f.elements.asnafRoute?.value!=='MUALAF'};
  f.addEventListener('input',event=>{updateMustahikScorePreview();if(event.target.name==='income')updateMustahikIncomeGuide()});
  f.addEventListener('change',event=>{if(event.target.name==='asnafRoute')toggleAwalMualaf();if(['income','incomeBand'].includes(event.target.name))updateMustahikIncomeGuide();if(event.target.name==='region')updateMustahikDomicilePreview();updateMustahikScorePreview()});
  toggleAwalMualaf();updateMustahikDomicilePreview();updateMustahikIncomeGuide();updateMustahikScorePreview();
 }
}
function allocationPage(){return inactivePageFallback('Alokasi & Persetujuan')}
function workbookStageModal(stage){
 const cfg=stage===1?{name:'Distribusi Tahap 1 — Acuan 1447H',money:{FAKIR:900000,MISKIN:500000,MUALAF:300000},packages:{FAKIR:3,MISKIN:2,MUALAF:1},balanceMoney:0,balanceRicePackages:0}: {name:'Distribusi Tahap 2 — Acuan 1447H',money:{FAKIR:1100000,MISKIN:500000,MUALAF:350000},packages:{FAKIR:7,MISKIN:3,MUALAF:2},balanceMoney:37500,balanceRicePackages:13.04};
 const eligible=scoped('mustahiks').filter(x=>x.status==='terverifikasi'&&['FAKIR','MISKIN','MUALAF'].includes(String(x.finalStatus||x.asnaf||'').toUpperCase()));
 const counts={FAKIR:eligible.filter(x=>(x.finalStatus||x.asnaf)==='FAKIR').length,MISKIN:eligible.filter(x=>(x.finalStatus||x.asnaf)==='MISKIN').length,MUALAF:eligible.filter(x=>(x.finalStatus||x.asnaf)==='MUALAF').length};
 const money=Object.keys(counts).reduce((a,k)=>a+counts[k]*cfg.money[k],0),packages=Object.keys(counts).reduce((a,k)=>a+counts[k]*cfg.packages[k],0);
 const duplicate=scoped('allocations').some(a=>a.source==='workbook-1447'&&a.stage===stage&&a.periodId===activePeriod()?.id&&a.status!=='ditolak');
 modal('Rencana Tahap '+stage+' — workbook 1447H',`<div class="alert light">Rencana ini memakai nilai tetap per asnaf dari sheet PEMBAGIAN TOTAL. Hanya data sintetis di prototype yang akan dipakai; tidak ada data pribadi workbook yang diimpor. Rencana ini menguji formula alokasi workbook, terpisah dari saldo transaksi demo yang nilainya hanya sampel.</div>${table(['Asnaf','Jumlah','Uang / orang','Total uang','Paket / orang','Total paket'],Object.keys(counts).map(k=>[k,counts[k],rup(cfg.money[k]),rup(counts[k]*cfg.money[k]),cfg.packages[k],counts[k]*cfg.packages[k]]))}<div class="cards">${stat('Total uang dasar',rup(money),'Sesuai tarif per asnaf')}${stat('Beras dasar',packages.toLocaleString('id-ID')+' paket',kg(packages*2.5))}</div>${stage===2?`<div class="alert warn">Saldo tahap 2 sesuai formula rekap: ${rup(cfg.balanceMoney)} dan ${cfg.balanceRicePackages.toLocaleString('id-ID')} paket (${kg(cfg.balanceRicePackages*2.5)}). Workbook menambahkan saldo agregat ini ke total Miskin; Prototype menyimpannya terpisah dan tidak membagikannya per orang sebelum metode disetujui.</div>`:''}${duplicate?'<div class="alert danger">Rencana tahap ini sudah pernah dibuat dan belum ditolak. Selesaikan atau tolak rencana yang ada sebelum membuat ulang.</div>':''}<form data-form="workbook-stage-allocation" data-stage="${stage}">${fld('Nama rencana','name',cfg.name,'text','required')}${textarea('Catatan','note','Mengikuti angka agregat workbook resmi 1447H/2026M; perlu persetujuan Pengurus sebelum penyaluran.')}${frmBtn('Simpan rencana sebagai draf')}</form>`,true);
 const form=document.querySelector('[data-form="workbook-stage-allocation"]');if(form){form.dataset.money=String(money);form.dataset.packages=String(packages);form.dataset.balanceMoney=String(cfg.balanceMoney);form.dataset.balanceRicePackages=String(cfg.balanceRicePackages);form.dataset.counts=JSON.stringify(counts);}
 if(duplicate&&form){const submit=form.querySelector('[type="submit"]');if(submit)submit.disabled=true;}
}
function createWorkbookStage(stage,name,note){
 const cfg=stage===1?{money:{FAKIR:900000,MISKIN:500000,MUALAF:300000},packages:{FAKIR:3,MISKIN:2,MUALAF:1},balanceMoney:0,balanceRicePackages:0}:{money:{FAKIR:1100000,MISKIN:500000,MUALAF:350000},packages:{FAKIR:7,MISKIN:3,MUALAF:2},balanceMoney:37500,balanceRicePackages:13.04};
 const ms=scoped('mustahiks').filter(x=>x.status==='terverifikasi'&&['FAKIR','MISKIN','MUALAF'].includes(String(x.finalStatus||x.asnaf||'').toUpperCase()));
 const items=ms.map(m=>{const a=m.finalStatus||m.asnaf;const packs=cfg.packages[a]||0;return {mustahikId:m.id,money:cfg.money[a]||0,rice:packs*WORKBOOK_BASELINE.distribution.packageKg,ricePackages:packs};});
 const counts={FAKIR:ms.filter(x=>(x.finalStatus||x.asnaf)==='FAKIR').length,MISKIN:ms.filter(x=>(x.finalStatus||x.asnaf)==='MISKIN').length,MUALAF:ms.filter(x=>(x.finalStatus||x.asnaf)==='MUALAF').length};
 if(scoped('allocations').some(a=>a.source==='workbook-1447'&&a.stage===stage&&a.periodId===activePeriod()?.id&&a.status!=='ditolak'))throw Error('Rencana tahap ini sudah ada pada periode aktif.');
 const a={id:id('AL'),tenantId:tenantId(),periodId:requirePeriod().id,name,status:'draf',createdAt:now(),createdBy:user().id,approvedBy:null,items,note,source:'workbook-1447',stage,counts,balanceMoney:cfg.balanceMoney,balanceRicePackages:cfg.balanceRicePackages,balanceRiceKg:cfg.balanceRicePackages*WORKBOOK_BASELINE.distribution.packageKg};
 db.allocations.push(a);aud('ALOKASI WORKBOOK','Buat tahap '+stage+' · '+rup(allocationMoney(a))+' · '+kg(allocationRice(a)));
}
function distributionPage(){return inactivePageFallback('Penyaluran Zakat')}
function reportsPage(){return inactivePageFallback('Laporan & Statistik')}
function workbookPage(){const b=WORKBOOK_BASELINE,d=b.distribution;return `${boxhead('Acuan Workbook Resmi — 1447H / 2026M','Ringkasan implementasi dari workbook tervalidasi. Angka berikut hanya agregat; identitas dan catatan pribadi warga tidak disalin ke prototype.') }<div class="cards">${stat('Total uang diterima',rup(b.receipts.money),'980 blanko · 3.114 jiwa')}${stat('Total beras zakat',kg(b.receipts.riceZakat),'1.882,6 kg')}${stat('Total beras infaq',kg(b.receipts.riceInfaq),'71,5 kg')}${stat('Mustahik terdaftar',b.mustahik.total,'Rekap sumber: 21 Fakir · 103 Miskin · 5 Mualaf')}</div><div class="two-col"><section class="card"><h3>Rekap penerimaan menurut operator</h3>${table(['Tab input','Jiwa','Uang','Blanko'],b.operators.map(x=>[x.name,x.jiwa,rup(x.money),x.blankos]))}<p class="caption">Angka operator berasal dari Summary2. Total ${b.receipts.jiwa.toLocaleString('id-ID')} jiwa, ${rup(b.receipts.money)} dan ${b.receipts.blankos} blanko.</p></section><section class="card"><h3>Komposisi penerimaan</h3>${table(['Kategori','Uang'],[['Zakat fitrah',rup(b.receipts.fitrah)],['Zakat maal',rup(b.receipts.maal)],['Zakat profesi',rup(b.receipts.profession)],['Fidyah',rup(b.receipts.fidyah)],['Kafarat',rup(b.receipts.kafarat)],['Infak / sedekah',rup(b.receipts.infaq)]])}<p class="caption">Total beras: ${kg(b.receipts.riceZakat)} zakat + ${kg(b.receipts.riceInfaq)} infaq = ${kg(b.receipts.riceTotal)}.</p></section></div><div class="card"><h3>Aturan penilaian mustahik</h3>${table(['Faktor','Skor workbook'],[['Wilayah (H)','Kosong 0; Non-[Daerah] tenant = 50; [Daerah] + RT tenant = 100'],['Tempat tinggal (I)','Milik sendiri 25; Menumpang 50; Kontrakan 75; Kost 100'],['Status pernikahan (J)','Pola mayoritas: Menikah 25; Tidak menikah 50; Cerai hidup 75; Cerai mati 100'],['Penghasilan (L)','NOL 100; <1 juta 80; 1–2 juta 60; 2–3 juta 40; 3–4 juta 20; 4–5 juta 0; >5 juta 0'],['Tanggungan (M)','1 = 25; 2 = 50; 3 = 75; teks 4 ATAU LEBIH = 100 (angka 4 default 0)'],['Jalur F/M (P)','Skor 0 kosong; >360 Fakir; >240 Miskin; selebihnya Cukup Layak'],['Jalur Asnaf lain (Q) & final (R)','Mualaf, Ibnu Sabil, Fisabilillah, Gharimin, Riqab, Amil; R memakai cabang formula Q/P yang sama']])}<div class="alert light">Pemetaan H pada form saat ini mengikuti Master Daerah/RW/RT tenant aktif dan menyimpan ID RT, bukan label tetap. Aturan awal workbook (NON RW 10) dipertahankan di sini hanya sebagai catatan sumber; input baru memakai Non-[Daerah] tenant dan [Daerah] dengan detail RT. Q diperluas ke enam jalur asnaf dengan posisi logika R yang sama seperti cabang Mualaf. Nominal dan bobot alokasi di bawah tetap merupakan baseline sumber untuk Fakir, Miskin, dan Mualaf saja.</div><div class="alert warn"><b>Perbedaan nilai tersimpan vs hitung ulang:</b> row 16 menyimpan R=MISKIN, tetapi formula R akan menghasilkan CUKUP LAYAK karena Q=MUALAF dan P=FAKIR. Hitung ulang formula: 21 Fakir, 102 Miskin, 1 Cukup Layak, 5 Mualaf; rekap Summary1 tetap memakai 21/103/5. Perlu keputusan apakah nilai sumber dipertahankan atau formula dihitung ulang.</div></div><div class="two-col"><section class="card"><h3>Pembagian uang per tahap</h3>${table(['Asnaf','Jumlah','Tahap 1 / orang','Total tahap 1','Tahap 2 / orang','Total tahap 2'],[['Fakir',21,rup(900000),rup(18900000),rup(1100000),rup(23100000)],['Miskin',103,rup(500000),rup(51500000),rup(500000),rup(51500000)],['Mualaf',5,rup(300000),rup(1500000),rup(350000),rup(1750000)],['TOTAL',129,'—',rup(d.stage1.money),'—',rup(d.stage2.moneyBase)]])}<div class="alert warn">Saldo tahap 1 ${rup(d.stage1.moneyBalance)} tidak masuk ke total penyaluran asnaf. Saldo tahap 2 ${rup(d.stage2.moneyBalance)} ditambahkan pada total Miskin oleh formula rekap, tetapi pembagian individual belum dirinci. Total Summary1 = ${rup(d.totalMoney)}. Saldo akhir uang pada PEMBAGIAN TOTAL!D25 = ${rup(d.finalMoneyBalance)}.</div></section><section class="card"><h3>Rekap akhir penyaluran per asnaf (Summary1)</h3>${table(['Asnaf','Jumlah jiwa','Uang','Beras (paket 2,5 kg)'],[['Fakir',21,rup(42000000),'210'],['Miskin',103,rup(103037500),'528,04'],['Mualaf',5,rup(3250000),'15'],['TOTAL',129,rup(d.totalMoney),String(d.totalRicePackages).replace('.',',')]])}<p class="caption">Angka paket sesuai nilai Summary1; label sumber pada kolom beras menyebut Kg, tetapi konversi ke kilogram hanya benar setelah dikalikan 2,5 kg/paket.</p></section><section class="card"><h3>Pembagian beras dalam paket</h3>${table(['Asnaf','Tahap 1 paket / orang','Total tahap 1','Tahap 2 paket / orang','Total tahap 2'],[['Fakir',3,63,7,147],['Miskin',2,206,3,309],['Mualaf',1,5,2,10],['TOTAL',null,d.stage1.ricePackages,null,d.stage2.riceBasePackages]])}<p class="caption">1 paket = ${d.packageKg} kg. Tahap 1 ${d.stage1.ricePackages} paket (${kg(d.stage1.riceKg)}); tahap 2 ${d.stage2.riceTotalPackages} paket (${kg(d.stage2.riceTotalKg)}) termasuk saldo ${d.stage2.riceBalancePackages} paket. Total rekap ${d.totalRicePackages} paket = ${kg(d.totalRiceKg)}.</p><div class="alert warn">P43 berisi angka manual ${d.stage1.riceManualPool} dan P49 saldo ${d.stage1.riceManualBalance}; keduanya tidak ikut pada penjumlahan Summary1 753,04 paket. Perlu klarifikasi.</div></section></div><div class="two-col"><section class="card"><h3>Rekonsiliasi bendahara</h3>${table(['Indikator','Summary2','BENDAHARA','Selisih'],[['Blanko',b.receipts.blankos,b.deposits.blankos,'0'],['Uang',rup(b.receipts.money),rup(b.deposits.money),rup(0)],['Beras',kg(b.receipts.riceTotal),kg(b.deposits.rice),kg(b.deposits.riceDiff)]])}<p class="caption">Sheet BENDAHARA memiliki ${b.deposits.rows} baris setoran terisi. Selisih beras ${kg(b.deposits.riceDiff)} dipertahankan sebagai temuan.</p></section></div><div class="card"><h3>Pemetaan lembar pendukung workbook</h3><p>Alur penerimaan, setoran bendahara, survei mustahik, alokasi dua tahap, dan pelacakan shift otomatis dipetakan ke modul interaktif; sistem tidak menyediakan jadwal Amil manual; shift hanya dimulai dari tombol Mulai Shift dan dicatat otomatis. Template tanda terima blanko, serah-terima uang/beras, tanda terima amil, tanda terima beras infaq, dan form anak yatim belum dibuat sebagai formulir cetak terpisah; saat ini dicatat sebagai kebutuhan lanjutan. FLOW 1/2 tetap menjadi rujukan diagram gambar, bukan tabel data.</p></div><div class="two-col"><section class="card"><h3>Struktur panitia</h3><h4>Divisi panitia</h4><ol>${b.divisions.map(x=>`<li>${e(x)}</li>`).join('')}</ol></section><section class="card"><h3>Catatan audit yang perlu keputusan</h3><ul>${b.issues.map(x=>`<li>${e(x)}</li>`).join('')}</ul><div class="alert light">Prototype tidak mengubah formula, tanggal, status, atau saldo sumber secara diam-diam. Temuan di atas menjadi daftar klarifikasi sebelum sistem dipakai operasional.</div></section></div>`}
function notificationsPage(){return window.__SIZISNUR_NOTIFICATION_CENTER?.renderPage?.()||'<section class="card"><h3>Pusat notifikasi sedang dimuat</h3><p class="caption">Muat ulang halaman jika modul notifikasi belum tersedia.</p></section>'}
function auditPage(){return inactivePageFallback('Audit & Arsip')}
function helpPage(){return inactivePageFallback('Panduan')}
function qr(data){try{return window.ZakatQR(data)}catch(err){return `<p class="caption">Kode: ${e(data)}</p>`}}
function receiptHtml(t){const p=person(t.personId),tt=transactionTotals(t),token='SIZISNUR|'+t.tenantId+'|'+t.id+'|'+t.serial;return `<div class="receipt"><h3>MASJID AN-NUR VPA</h3><p>BUKTI PENERIMAAN ZAKAT • DEMO</p><hr><div class="line"><span>No. Seri</span><b>${e(t.serial)}</b></div><div class="line"><span>Nomor Transaksi</span><b>${e(t.id)}</b></div><div class="line"><span>Waktu</span><span>${e(prettyDate(t.createdAt))}</span></div><div class="line"><span>Muzakki</span><b>${e(displayName(p))}</b></div><div class="line"><span>Jumlah Jiwa</span><b>${e(t.jiwa)}</b></div><div class="line"><span>Amil</span><span>${e(who(t.handledBy))}</span></div><hr>${t.lines.map(l=>`<div class="line"><span>${e(l.category)} (${l.type==='uang'?'Rp':'kg'})</span><b>${l.type==='uang'?rup(l.value):kg(l.value)}</b></div>`).join('')}<hr><div class="line"><span><b>TOTAL UANG</b></span><b>${rup(tt.money)}</b></div><div class="line"><span><b>TOTAL BERAS</b></span><b>${kg(tt.rice)}</b></div><div class="line"><span>Status</span><b>${e(t.status)}</b></div>${qr(token)}<p>QR valid • scan memuat token verifikasi<br>Konfirmasi di menu Portal Publik</p><p class="mono" style="word-break:break-all">${e(token)}</p><hr><p>Terima kasih telah menunaikan zakat.<br>BUKAN BUKTI PEMBAYARAN RESMI</p></div>`}
function printWindow(title, body, dupe = false) { const basePath = window.__SIZISNUR_ROUTER?.basePath || '/'; const baseHref = new URL(basePath, window.location.origin).href; const htmlContent = `<!doctype html> <html lang="id"> <head> <meta charset="utf-8"> <base href="${e(baseHref)}"> <title>${e(title)}</title><style>body{font-family:Arial,sans-serif;padding:18px;color:#19303b;}h2{font-size:20px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ddd;padding:8px;font-size:12px}.receipt{font-family:monospace;text-align:center;max-width:320px;border:1px dashed #aaa;margin:20px auto;padding:15px}.receipt .line{display:flex;justify-content:space-between;text-align:left;font-size:11px;gap:10px;padding:5px 0}.receipt h3{margin:0}.receipt p{font-size:9px}.receipt hr{border:0;border-top:1px dashed #bbb}.receipt svg{width:125px;height:125px;margin:12px}.pagebreak{break-after:page;page-break-after:always}@page{size:auto;margin:12mm}@media print{.tool{display:none}}</style></head><body><div class="tool"><button onclick="window.print()">Cetak</button> — Simulasi, bukan dokumen resmi</div>${body} ${dupe ? `<div class="pagebreak"></div>${body}` : ''}</body></html>`; const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' }); const blobUrl = URL.createObjectURL(blob); const win = window.open(blobUrl,'_blank','width=850,height=850'); if (!win) { URL.revokeObjectURL(blobUrl);toast('Popup diblokir. Izinkan popup agar bisa mencetak.', 'error'); return;}win.focus(); win.addEventListener('load',()=>{URL.revokeObjectURL(blobUrl);},{once: true});}
function verifiedResult(q){const tx=db.transactions.find(t=>t.tenantId==='TN-ANNUR'&&(t.id===q||t.serial===q||(['SIZISNUR|',LEGACY_QR_PREFIX].some(prefix=>(prefix+t.tenantId+'|'+t.id+'|'+t.serial)===q))));if(!tx)return `<div class="alert danger">Tidak ditemukan pada data demo. Tidak ada data pribadi yang dibuka.</div>`;return `<div class="alert"><b>Nomor ditemukan dalam data simulasi ✓</b><br>Seri: ${e(tx.serial)}<br>ID: ${e(tx.id)}<br>Tanggal: ${e(prettyDate(tx.createdAt))}<br>Kategori: ${e(tx.lines.map(x=>x.category).join(', '))}<br>Status: ${e(tx.status)}<br><small>Tidak menampilkan nama, kontak, atau petugas.</small></div>`}
function downloadFile(name,mime,content){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type:mime}));a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function csv(rows){return '\ufeff'+rows.map(row=>row.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n')}
function mutate(f,opts={}){try{f();persist();if(opts.close!==false){saveModalDrafts();state.modal=null}if(opts.render!==false)render();if(opts.message)toast(opts.message);return true}catch(err){console.error(err);toast(err.message||String(err),'error');return false}}
function requirePeriod(){const p=activePeriod();if(!p)throw Error('Tidak ada periode aktif.');return p}
// All actions are client-side simulations. Permission checks are illustrative, not security boundaries.
document.addEventListener('click',ev=>{
const openedAccountMenu=document.querySelector('.topbar-account.open');
if(openedAccountMenu&&!ev.target.closest('.topbar-account')){
 const openedToggle=openedAccountMenu.querySelector('.account-chip');
 const openedDropdown=openedAccountMenu.querySelector('.account-dropdown');
 openedAccountMenu.classList.remove('open');
 if(openedToggle)openedToggle.setAttribute('aria-expanded','false');
 if(openedDropdown)openedDropdown.hidden=true;
}
const openSide=document.getElementById('side');
if(openSide?.classList?.contains('open')&&!ev.target.closest('#side')&&!ev.target.closest('[data-action="toggle-menu"]')){
 openSide.classList.remove('open');
 document.body.classList.remove('nav-open');
}
const identityTrigger = ev.target.closest('[data-identity-peek-trigger]');
if(identityTrigger){
 ev.preventDefault();
 if(identityPeekTrigger===identityTrigger&&identityPeekPinned)closeIdentityPeek();
 else openIdentityPeek(identityTrigger,true);
 return;
}
if(identityPeekPopover&&!identityPeekPopover.hidden&&!ev.target.closest('[data-identity-peek-popover]'))closeIdentityPeek();
const pageButton = ev.target.closest('[data-table-page]');
if (pageButton) {
 const component = pageButton.closest('[data-table-component]');
 const tableId = component?.dataset.tableComponent;
 const record = tableId ? tableRegistry.get(tableId) : null;
 if (component && record && !pageButton.disabled) {
  ev.preventDefault();
  const requestedPage = Number(pageButton.dataset.tablePage);
  const nextPage = Math.max(1, Math.min(Math.ceil(record.rows.length / TABLE_PAGE_SIZE), requestedPage || 1));
  tablePageState.set(tableId, nextPage);
  component.outerHTML = renderTableBlock(tableId);
 }
 return;
}
const explicitModalClose=ev.target.closest('[data-modal-close]');if(explicitModalClose&&explicitModalClose.closest('.modal')){ev.preventDefault();saveModalDrafts();state.modal=null;renderModal();return}
saveModalDrafts();
const b=ev.target.closest('[data-action]');if(!b)return;
const a=b.dataset.action, key=b.dataset.id;
if(a!=='close-modal-bg')touch();
try{switch(a){
case'navigate':navigate(b.dataset.page);break;
case'landing':window.__SIZISNUR_CLOSE_ACTIVE_AMIL_SHIFT?.('navigation-exit');state.page='landing';state.modal=null;render();window.scrollTo(0,0);break;
case'go-login':state.page=user()?'dashboard':'login';state.modal=null;render();window.scrollTo(0,0);break;
case'back-home':window.__SIZISNUR_CLOSE_ACTIVE_AMIL_SHIFT?.('navigation-exit');state.page='landing';state.modal=null;render();window.scrollTo(0,0);break;
case'toggle-menu':{const side=document.getElementById('side');side?.classList.toggle('open');document.body.classList.toggle('nav-open',Boolean(side?.classList?.contains('open')));break}
case'account-toggle':{const menu=b.closest('.topbar-account');if(menu){const isOpen=menu.classList.toggle('open');const dropdown=menu.querySelector('.account-dropdown');if(dropdown)dropdown.hidden=!isOpen;b.setAttribute('aria-expanded',String(isOpen))}break}
case'theme':localStorage.setItem(THEMEKEY,localStorage.getItem(THEMEKEY)==='dark'?'light':'dark');render();break;
case'logout':requestLogout();break;
 case'cancel-logout':state.modal=null;renderModal();break;
 case'confirm-logout':state.modal=null;logout();break;
case'public':window.__SIZISNUR_CLOSE_ACTIVE_AMIL_SHIFT?.('navigation-exit');state.page='public';state.modal=null;render();break;
case'back-dashboard':navigate('dashboard');break;
case'back-login':state.page='login';state.modal=null;render();break;
case'close-modal':saveModalDrafts();state.modal=null;renderModal();break;
case'close-modal-bg':break;
case'edit-rules':check('settings');assertRole(['Admin']);state.ruleEditMode=true;state.ruleDraft=ruleSnapshot(rule());state.pendingRuleUpdate=null;state.ruleReplaySourceId=null;render();break;
case'cancel-rule-edit':state.ruleEditMode=false;state.ruleDraft=null;state.pendingRuleUpdate=null;state.ruleReplaySourceId=null;state.modal=null;render();break;
case'rule-history':check('settings');ruleHistoryListModal();break;
case'rule-history-detail':check('settings');ruleHistoryDetailModal(key);break;
case'rule-history-replay':check('settings');ruleReplayConfirmModal(key);break;
case'confirm-rule-replay':check('settings');assertRole(['Admin']);{const item=ruleHistoryForTenant().find(entry=>entry.id===key);if(!item)throw Error('Riwayat tarif tidak ditemukan pada lembaga aktif.');state.ruleEditMode=true;state.ruleDraft=cloneRuleSnapshot(item.rules||{});state.ruleReplaySourceId=item.id;state.pendingRuleUpdate=null;state.modal=null;render();toast('Nilai riwayat dimuat sebagai rancangan. Perbarui sumber aturan dan SK wilayah terbaru.');}break;
case'cancel-rule-save':state.pendingRuleUpdate=null;state.modal=null;render();break;
case'confirm-rule-save':check('settings');assertRole(['Admin']);mutate(()=>applyPendingRuleUpdate(),{message:'Tarif dan parameter lembaga berhasil diterapkan sebagai versi baru'});break;
case'user-new':check('users');userModal();break;
case'user-edit':check('users');userModal(scoped('users').find(x=>x.id===key));break;
case'user-toggle':check('users');mutate(()=>{assertRole(['Admin']);const u=scoped('users').find(x=>x.id===key);if(!u||u.id===user().id)throw Error('Tidak dapat menonaktifkan akun sendiri');if(u.deletionStatus==='deleted')throw Error('Akun yang sudah dihapus tidak dapat diaktifkan kembali melalui tombol status biasa.');u.active=!u.active;aud('USER',`Status ${displayName(u)}: ${u.active?'aktif':'nonaktif'}`)},{message:'Status akun berubah'});break;
case'user-deletion-approve':{check('users');assertRole(['Admin']);const request=(db.accountDeletionRequests||[]).find(item=>item.id===key&&item.tenantId===tenantId()&&item.status==='menunggu');const target=request?db.users.find(item=>item.id===request.userId&&item.tenantId===tenantId()):null;if(!request||!target||target.role==='Admin')throw Error('Permintaan penghapusan tidak ditemukan atau tidak valid.');modal('Konfirmasi persetujuan penghapusan',`<div class="alert warn"><b>Konsekuensi persetujuan</b><p>Akun ${e(displayName(target))} (${e(target.role)}) akan dinonaktifkan dan tidak dapat digunakan untuk login. Catatan transaksi, shift, setoran, distribusi, dan audit tetap dipertahankan.</p></div><p>Pastikan penugasan dan tanggung jawab petugas sudah dialihkan sebelum menyetujui.</p><div class="form-actions">${btn('Kembali','close-modal','sm')} ${btn('Setujui dan nonaktifkan akun','confirm-user-deletion','sm danger',`data-id="${e(request.id)}"`)}</div>`);break;}
case'user-deletion-reject':{check('users');assertRole(['Admin']);const request=(db.accountDeletionRequests||[]).find(item=>item.id===key&&item.tenantId===tenantId()&&item.status==='menunggu');if(!request)throw Error('Permintaan penghapusan tidak ditemukan atau sudah diputuskan.');modal('Tolak permintaan penghapusan',`<div class="alert light">Permintaan akan ditandai ditolak. Akun tetap aktif dan dapat digunakan seperti biasa.</div><div class="form-actions">${btn('Batal','close-modal','sm')} ${btn('Ya, tolak permintaan','confirm-user-deletion-reject','sm danger',`data-id="${e(request.id)}"`)}</div>`);break;}
case'confirm-user-deletion':resolveAccountDeletionRequest(key,true);break;
case'confirm-user-deletion-reject':resolveAccountDeletionRequest(key,false);break;
case'period-new':check('periods');modal('Buat periode',`<form data-form="period-new">${fld('Nama periode *','name','...','text','required')}${sel('Apakah periode ini berada di dalam bulan Ramadhan?','isRamadan',[['','Pilih klasifikasi periode'],['no','Tidak · periode di luar Ramadhan'],['yes','Ya · periode khusus Ramadhan']],'','required')}<p class="caption">Pilihan ini menjadi klasifikasi tetap periode dan menentukan ketersediaan Zakat Fitrah pada seluruh kanal transaksi serta aturan distribusi.</p>${frmBtn('Simpan periode draf')}</form>`);break;
case'period-open':check('periods');mutate(()=>{assertRole(['Admin']);if(activePeriod())throw Error('Tutup periode yang aktif terlebih dahulu');let p=scoped('periods').find(x=>x.id===key);if(!p||p.status!=='draf')throw Error('Periode tidak sesuai');if(typeof p.isRamadan!=='boolean')p.isRamadan=/ramadan|ramadhan/i.test(String(p.name||''));p.status='aktif';p.openedAt=now();aud('PERIODE','Buka '+p.name+' · '+(p.isRamadan?'Ramadhan':'di luar Ramadhan'))},{message:'Periode aktif sekarang'});break;
case'period-delete':{check('periods');assertRole(['Admin']);const p=scoped('periods').find(x=>x.id===key);if(!p||p.status!=='draf')throw Error('Hanya periode berstatus Draf yang dapat dihapus. Periode aktif dan arsip tidak dapat dihapus.');const dependencies=periodDependencies(p);if(dependencies.length)throw Error('Draf tidak dapat dihapus karena masih terhubung dengan '+periodDependencySummary(dependencies)+'. Tinjau catatan terkait melalui alur masing-masing terlebih dahulu.');modal('Hapus periode draf',`<div class="alert warn"><b>Periode ini akan dihapus permanen dari data prototype.</b><p>Pastikan nama dan ID periode sudah benar. Tindakan ini hanya tersedia untuk periode berstatus Draf yang belum mempunyai catatan terkait.</p></div><div class="mini-list"><div class="mini-item"><span>Nama periode</span><b>${e(p.name)}</b></div><div class="mini-item"><span>ID periode</span><b class="mono">${e(p.id)}</b></div><div class="mini-item"><span>Status</span>${tag(p.status)}</div></div><div class="form-actions">${btn('Batal','close-modal','sm')} ${btn('Ya, hapus draf','confirm-period-delete','sm danger',`data-id="${e(p.id)}"`)}</div>`);break}
case'confirm-period-delete':check('periods');mutate(()=>{assertRole(['Admin']);const index=db.periods.findIndex(x=>x.id===key&&x.tenantId===tenantId());const p=index>=0?db.periods[index]:null;if(!p||p.status!=='draf')throw Error('Hanya periode berstatus Draf yang dapat dihapus. Periode aktif dan arsip tidak dapat dihapus.');const dependencies=periodDependencies(p);if(dependencies.length)throw Error('Periode tidak dapat dihapus karena catatan terkait baru saja dibuat: '+periodDependencySummary(dependencies)+'. Tidak ada data yang dihapus.');db.periods.splice(index,1);if(state.filters?.reportPeriod===key)state.filters.reportPeriod='';aud('PERIODE','Hapus draf '+p.name+' ('+p.id+')')},{message:'Periode draf berhasil dihapus'});break;
case'period-close':check('periods');modal('Konfirmasi tutup periode',`<div class="alert warn">Periode ditutup dan diarsipkan jika tidak ada setoran tertunda atau rencana menunggu persetujuan. Pengarsipan tidak menghapus data.</div><div class="form-actions">${btn('Ya, tutup periode','confirm-period-close','danger',`data-id="${key}"`)}</div>`);break;
case'confirm-period-close':check('periods');mutate(()=>{let p=scoped('periods').find(x=>x.id===key);if(!p||p.status!=='aktif')throw Error('Periode tidak aktif');if(scoped('transactions').some(t=>t.periodId===key&&(t.status==='pending'||t.status==='disetor')))throw Error('Masih ada transaksi belum selesai disetor.');if(scoped('deposits').some(x=>x.periodId===key&&x.status!=='terverifikasi'))throw Error('Masih ada setoran tidak cocok.');if(scoped('allocations').some(x=>x.periodId===key&&x.status==='diajukan'))throw Error('Masih ada rencana menunggu approval.');if(scoped('allocations').filter(x=>x.periodId===key&&x.status==='disetujui').some(a=>a.items.some(i=>!scoped('distributions').some(d=>d.allocationId===a.id&&d.mustahikId===i.mustahikId))))throw Error('Masih ada item alokasi disetujui yang belum disalurkan.');p.status='arsip';p.closedAt=now();aud('PERIODE','Arsip '+p.name)},{message:'Periode selesai dan diarsipkan'});break;
case'workbook-stage-new':check('workbook');check('allocation');assertRole(['Bendahara']);workbookStageModal(num(b.dataset.stage));break;

} }catch(err){console.error(err);toast(err.message,'error')}
});
document.addEventListener('submit',async ev=>{
const f=ev.target.closest('form[data-form]');if(!f)return;ev.preventDefault();touch();const d=getForm(f),idKey=f.dataset.id;
let identityChoice=null;if(['mustahik','user'].includes(f.dataset.form)&&window.__SIZISNUR_IDENTITY){const current=f.dataset.form==='mustahik'?(idKey?scoped('mustahiks').find(x=>x.id===idKey):null):(idKey?scoped('users').find(x=>x.id===idKey):null);const currentPerson=current?(f.dataset.form==='mustahik'?person(current.personId):(current.personId?person(current.personId):null)):null;try{identityChoice=await window.__SIZISNUR_IDENTITY.resolve(tenantId(),d.name,{excludePersonId:currentPerson?.id,excludeUserId:f.dataset.form==='user'?current?.id:undefined});if(identityChoice.cancelled)return;if(current&&identityChoice.same&&identityChoice.person&&currentPerson&&identityChoice.person.id!==currentPerson.id)throw Error('Nama ini cocok dengan identitas orang lain. Record yang sudah memiliki transaksi atau riwayat tidak digabung otomatis. Batalkan dan minta Admin lembaga meninjau duplikasi identitas terlebih dahulu.')}catch(error){toast(error.message||String(error),'error');return}}
if(f.dataset.form==='mustahik'&&idKey){const current=scoped('mustahiks').find(x=>x.id===idKey);const currentPerson=current?person(current.personId):null;if(!current){toast('Data survei Mustahik tidak ditemukan.','error');return}if(typeof window.confirm==='function'&&!window.confirm(`Simpan perubahan survei untuk ${displayName(currentPerson,'calon mustahik')}? Perubahan akan memperbarui data identitas dan hasil penilaian.`))return}
if(f.dataset.form==='rules'){try{requestRuleSave(d)}catch(error){console.error(error);toast(error.message||String(error),'error')}return}
const didSave=mutate(()=>{switch(f.dataset.form){
case'user':{check('users');assertRole(['Admin']);let u=idKey?scoped('users').find(x=>x.id===idKey):null;const email=String(d.email||'').trim().toLowerCase(),phone=String(d.phone||'').trim(),digits=phone.replace(/\D/g,''),phoneKey=digits.startsWith('0')?'62'+digits.slice(1):digits.startsWith('8')?'62'+digits:digits,role=String(d.role||''),name=String(d.name||'').trim(),callName=String(d.callName||'').trim();if(!name||!email||!phone)throw Error('Nama, email, dan nomor WhatsApp wajib diisi');if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Format email belum valid');if(!/^\+?[0-9][0-9\s().-]*$/.test(phone)||digits.length<9||digits.length>15||!/^\d{9,15}$/.test(phoneKey))throw Error('Nomor WhatsApp hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit)');if(scoped('users').some(x=>x.id!==idKey&&x.role===role&&(String(x.email||'').trim().toLowerCase()===email||normalizePhone(x.phone)===phoneKey)))throw Error('Email atau nomor WhatsApp sudah digunakan pada role yang sama di lembaga ini');if(!u){u={id:id('US'),tenantId:tenantId(),active:true};db.users.push(u)}const resolvedCallName=identityChoice?.same?(identityChoice.callName||''):(identityChoice?.callName||callName||u.callName||'');Object.assign(u,{name,callName:resolvedCallName,phone,email,role});if(identityChoice?.same&&identityChoice.person)u.personId=identityChoice.person.id;aud('USER','Simpan akun '+displayName(u));break}
case'period-new':{check('periods');assertRole(['Admin']);if(!String(d.name||'').trim())throw Error('Nama periode harus diisi');if(!['yes','no'].includes(d.isRamadan))throw Error('Pilih apakah periode ini berada di dalam atau di luar bulan Ramadhan.');const isRamadan=d.isRamadan==='yes';db.periods.push({id:id('PR'),tenantId:tenantId(),name:d.name.trim(),isRamadan,status:'draf',openedAt:null,closedAt:null});aud('PERIODE',`Buat draf ${d.name} · ${isRamadan?'Ramadhan':'di luar Ramadhan'}`);break}
case'rules':throw Error('Perubahan tarif harus melalui modal konfirmasi terlebih dahulu.')
case'mustahik':{
 check('mustahik');assertRole(['Admin']);
 if(!d.name.trim()||!d.address.trim())throw Error('Identitas mustahik tidak lengkap');
 const nik=String(d.nik||'').trim();
 if(nik&&!validNikInput(nik))throw Error('NIK tidak valid. Harus terdiri dari tepat 16 digit angka sesuai standar KTP Indonesia.');
 const phone=String(d.phone||'').trim();
 if(phone&&(!/^\+?[0-9][0-9\s().-]*$/.test(phone)||phone.replace(/\D/g,'').length<9||phone.replace(/\D/g,'').length>15))throw Error('Nomor WhatsApp hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit)');
 const incomeCheck=validateMustahikIncome(d.income,d.incomeBand);
 if(!incomeCheck.valid)throw Error(incomeCheck.message);
 const domicileInfo=window.__SIZISNUR_MUSTAHIK_DOMICILE_INFO?.(d.region,tenantId());
 if(domicileInfo&&!domicileInfo.valid)throw Error(domicileInfo.message||'Pilih ulang wilayah penilaian dari Master Wilayah lembaga aktif.');
 let m=idKey?scoped('mustahiks').find(x=>x.id===idKey):null,p=m?person(m.personId):null;
 const selectedExisting=!!identityChoice?.same&&!!identityChoice.person;
 if(selectedExisting)p=identityChoice.person;
 if(!m&&p)m=scoped('mustahiks').find(x=>x.personId===p.id)||null;
 const isNewPerson=!p;
 if(!p)p={id:id('PS'),tenantId:tenantId(),callName:identityChoice?.callName||''};
 if(m||!selectedExisting)Object.assign(p,{name:d.name.trim(),phone:d.phone.trim(),email:p.email||'',address:d.address.trim()});
 if(typeof window.__SIZISNUR_SYNC_MUSTAHIK_DOMICILE==='function')window.__SIZISNUR_SYNC_MUSTAHIK_DOMICILE(p,d.region,tenantId());
 else if(d.domicileStatus&&window.__SIZISNUR_SAVE_DOMICILE)window.__SIZISNUR_SAVE_DOMICILE(p,d,tenantId());
 if(isNewPerson)db.persons.push(p);
 if(!m){m={id:id('MS'),tenantId:tenantId(),personId:p.id,createdAt:now()};db.mustahiks.push(m)}
 if(!m.createdAt)m.createdAt=now();ensureMustahikRegistrationId(m,m.createdAt);
 const route=normalizeMustahikAsnafRoute(d.asnafRoute),score=scoreMustahik(d),classification=classifyMustahik(score,route);
 Object.assign(m,{region:d.region,job:d.job.trim(),income:incomeCheck.value??0,incomeBand:d.incomeBand,housing:d.housing,marital:d.marital,dependents:d.dependents,converted:route==='MUALAF',mualafRoute:route==='MUALAF',asnafRoute:route,awalMualaf:route==='MUALAF'?String(d.awalMualaf||'').trim():'',jalurFM:classification.jalurFM,finalStatus:classification.finalStatus,asnaf:classification.finalStatus,status:d.status,surveyNote:d.surveyNote||'',score,verifiedBy:d.status==='terverifikasi'?user().id:null});
 Object.assign(p,{nik:d.nik.trim(),birthPlace:d.birthPlace.trim(),birthDate:d.birthDate});
 if(m||!selectedExisting)Object.assign(p,{phone:d.phone.trim(),address:d.address.trim()});
 aud('MUSTAHIK',(idKey?'Perubahan survei ':'Survei ')+displayName(p)+' skor '+score+' final '+classification.finalStatus);
 break
}
case'workbook-stage-allocation':{check('workbook');check('allocation');assertRole(['Bendahara']);const stage=num(f.dataset.stage);if(![1,2].includes(stage))throw Error('Tahap tidak valid');createWorkbookStage(stage,d.name.trim(),d.note.trim());break}
case'verify-public':{const holder=document.getElementById('verify-result');if(holder){holder.innerHTML=verifiedResult(d.token.trim());state.filters.verify=d.token.trim()}return}
} },{message:undefined,close:!['transaction','verify-public'].includes(f.dataset.form),render:!['transaction','verify-public'].includes(f.dataset.form)});if(didSave&&!['transaction','verify-public'].includes(f.dataset.form))clearModalDraft(f);
});
document.addEventListener('keydown',ev=>{
 if(ev.key==='Escape'){
  const menu=document.querySelector('.topbar-account.open');
  if(menu){menu.classList.remove('open');const toggle=menu.querySelector('.account-chip');const dropdown=menu.querySelector('.account-dropdown');if(toggle){toggle.setAttribute('aria-expanded','false');toggle.focus()}if(dropdown)dropdown.hidden=true}
  const side=document.getElementById('side');
  if(side?.classList?.contains('open')){side.classList.remove('open');document.body.classList.remove('nav-open')}
 }
});
document.addEventListener('input',ev=>{const form=ev.target.form;if(form?.closest?.('.modal'))saveModalDraft(form)});
document.addEventListener('change',ev=>{const form=ev.target.form;if(form?.closest?.('.modal'))saveModalDraft(form)});
window.addEventListener('storage',ev=>{if(ev.key===DBKEY&&ev.newValue){let incoming=safeJSON(ev.newValue,null);if(incoming&&incoming.version===5){replaceDatabase(incoming);if(user())render()}}});
// SiZisNur public product introduction — entirely static; does not change elicited operational features.
function loginView(){return '<main class="content"><section class="card"><h2>Autentikasi belum dimuat</h2><p>Muat ulang halaman aplikasi untuk membuka modul autentikasi.</p></section></main>'}
function publicView(){return '<main class="content"><section class="card"><h2>Portal Publik belum dimuat</h2><p>Muat ulang halaman aplikasi untuk membuka modul Portal Publik.</p></section></main>'}
function landingView(){return '<main class="content"><section class="card"><h2>Landing page belum dimuat</h2><p>Modul landing SiZisNur V5 belum tersedia. Muat ulang halaman aplikasi.</p></section></main>'}


// Enable public view without login; no sensitive data is returned from its summary renderer.
const _render=render;render=function(){document.body.classList.toggle('dark',localStorage.getItem(THEMEKEY)==='dark');
// Leaving the tariff screen discards any unapplied edit/replay draft so re-entry is read-only.
if(state.page!=='settings'&&state.ruleEditMode){state.ruleEditMode=false;state.ruleDraft=null;state.ruleReplaySourceId=null;state.pendingRuleUpdate=null}
if(state.page==='landing'){document.getElementById('app').innerHTML=landingView();renderModal();return}
if(state.page==='platform')state.page='public';if(state.page==='public'){document.getElementById('app').innerHTML=publicView(!!user());renderModal();return}_render()};
window.__SiZisNurBridge={get db(){return db},set db(v){replaceDatabase(v)},onDatabaseReplace,get seed(){return seed},get seedMultiTenant(){return seedMultiTenant},get DBKEY(){return DBKEY},get SESSIONKEY(){return SESSIONKEY},get THEMEKEY(){return THEMEKEY},get state(){return state},get session(){return session},set session(v){session=v},get ROLES(){return ROLES},get PAGES(){return PAGES},get user(){return user},get tenant(){return tenant},get tenantId(){return tenantId},get scoped(){return scoped},set scoped(fn){if(typeof fn!=='function')throw new TypeError('Scoped helper must be a function');scoped=fn},get activePeriod(){return activePeriod},get rule(){return rule},get person(){return person},get displayName(){return displayName},get profileAvatarMarkup(){return profileAvatarMarkup},get identityPeekMarkup(){return identityPeekMarkup},get identityPeekUser(){return identityPeekUser},get identityPeekByName(){return identityPeekByName},get who(){return who},get now(){return now},get today(){return today},get id(){return id},get e(){return e},get rup(){return rup},get kg(){return kg},get tag(){return tag},get fld(){return fld},get sel(){return sel},get textarea(){return textarea},get btn(){return btn},get boxhead(){return boxhead},get stat(){return stat},get table(){return table},get paginateRows(){return paginateRows},get tablePageSize(){return TABLE_PAGE_SIZE},get modal(){return modal},get render(){return render},get persist(){return persist},get aud(){return aud},set aud(fn){aud=fn},get toast(){return toast},get navigate(){return navigate},get login(){return login},get logout(){return logout},get requestLogout(){return requestLogout},get metrics(){return metrics},get transactionTotals(){return transactionTotals},get receiptHtml(){return receiptHtml},get publicView(){return publicView},get verifiedResult(){return verifiedResult},get printWindow(){return printWindow},get qr(){return qr},get downloadFile(){return downloadFile},get csv(){return csv},get can(){return can},get renderPage(){return renderPage},get settingsPage(){return settingsPage},get ruleSnapshot(){return ruleSnapshot},get ruleHistoryForTenant(){return ruleHistoryForTenant},get requestRuleSave(){return requestRuleSave},get applyPendingRuleUpdate(){return applyPendingRuleUpdate},get tenantPage(){return tenantPage},get transactionsPage(){return transactionsPage},get depositsPage(){return depositsPage},get distributionPage(){return distributionPage},get helpPage(){return helpPage},get landingView(){return landingView},get dashboard(){return dashboard},get auditPage(){return auditPage},get reportsPage(){return reportsPage},get allocationPage(){return allocationPage},get mustahikPage(){return mustahikPage},get mustahikModal(){return mustahikModal},get saveModalDraft(){return saveModalDraft},get saveModalDrafts(){return saveModalDrafts},get restoreModalDraft(){return restoreModalDraft},get restoreModalDrafts(){return restoreModalDrafts},get clearModalDraft(){return clearModalDraft},set(name,fn){if(name==='renderPage')renderPage=fn;else if(name==='can')can=fn;else if(name==='assertRole')assertRole=fn;else if(name==='tenantId')tenantId=fn;else if(name==='scoped'){if(typeof fn!=='function')throw new TypeError('Scoped helper must be a function');scoped=fn}else if(name==='login')login=fn;else if(name==='logout')logout=fn;else if(name==='transactionTotals')transactionTotals=fn;else if(name==='metrics')metrics=fn;else if(name==='transactionsPage')transactionsPage=fn;else if(name==='depositsPage')depositsPage=fn;else if(name==='distributionPage')distributionPage=fn;else if(name==='helpPage')helpPage=fn;else if(name==='landingView')landingView=fn;else if(name==='dashboard')dashboard=fn;else if(name==='auditPage')auditPage=fn;else if(name==='reportsPage')reportsPage=fn;else if(name==='tenantPage')tenantPage=fn;else if(name==='allocationPage')allocationPage=fn;else if(name==='mustahikPage')mustahikPage=fn;else if(name==='render')render=fn;else if(name==='settingsPage')settingsPage=fn;else if(name==='publicView')publicView=fn;else if(name==='receiptHtml')receiptHtml=fn;else if(name==='verifiedResult')verifiedResult=fn;else if(name==='auditHash')window.__SiZisNurAuditHash=fn;else if(name==='auditVerify')window.__SiZisNurAuditVerify=fn;else throw Error('Unknown SiZisNur extension hook '+name)}};
window.__SIZISNUR_MUSTAHIK_IDS={ensure:ensureMustahikRegistrationId,migrate:migrateMustahikRegistrationIds,next:nextMustahikRegistrationId,date:mustahikRegistrationDate};
render();
})();
