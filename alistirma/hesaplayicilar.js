(function () {
  'use strict';
  const sayi = x => x.toLocaleString('tr-TR', {maximumFractionDigits: 2});
  function taraf(x) { return x === 0 ? 'Eşit' : x > 0 ? 'Sağ' : 'Sol'; }
  function oran(x, toplam) { return '%' + sayi(100 * Math.abs(x) / toplam); }
  const araclar = [
    {
      ad:'Kalorik', baslik:'Kalorik test', birim:'°/sn',
      bilgi:'Her uyarı için maksimum yavaş faz hızının mutlak değerini gir. Yanıt yoksa ölçüm kaydını kontrol et. Boş alanlar sıfır sayılmaz.',
      alan:['Sağ sıcak','Sağ soğuk','Sol sıcak','Sol soğuk'], ornek:[30,20,15,15],
      yontem:'Jongkees formülleri. Kanal parezisi için sağ ve sol kulak toplamlarının farkını, yön üstünlüğü için sağa ve sola vuran yanıt toplamlarının farkını kullan. Her farkın mutlak değerini dört yanıtın toplamına böl ve 100 ile çarp. Sağa vuranlar sağ sıcak ve sol soğuktur.',
      kaynak:'Jongkees, Maas ve Philipszoon (1962), Practica Oto-Rhino-Laryngologica 24, 65–93.',
      hesap([a,b,c,d]) {
        const t=a+b+c+d, k=Number(((c+d)-(a+b)).toFixed(8)), y=Number(((a+d)-(b+c)).toFixed(8));
        if (!t) throw Error('Dört yanıt da sıfır olduğunda oran hesaplanamaz.');
        return [['Kanal parezisi',oran(k,t)],['Daha düşük toplam',taraf(k)],['Yön üstünlüğü',oran(y,t)],['Baskın hızlı faz',taraf(y)]];
      }
    },
    {
      ad:'VEMP', baslik:'cVEMP / oVEMP asimetrisi', birim:'aynı birim',
      bilgi:'Aynı testteki iki tepe arası amplitüdleri uyarılan kulağa göre gir. cVEMP için kas aktivitesine göre düzeltilmiş değerleri kullan. oVEMP’te karşı gözden kaydı dikkate al. Yanıt alınamadıysa sıfır girme.',
      alan:['Sağ kulak','Sol kulak'], ornek:[1.2,0.8],
      yontem:'Asimetri oranı = 100 × |Sağ − Sol| / (Sağ + Sol). Karşılaştırılan amplitüdler aynı yöntemle ölçülmelidir.',
      kaynak:'Rosengren ve ark. (2019), Vestibular evoked myogenic potentials in practice. doi:10.1016/j.cnp.2019.01.005',
      hesap([a,b]) {
        if (!a || !b) throw Error('İki tarafta da ölçülebilir yanıt gerekli.');
        return [['Asimetri oranı',oran(a-b,a+b)],['Daha düşük amplitüd',taraf(b-a)]];
      }
    },
    {
      ad:'ABR', baslik:'ABR latans ve amplitüd', birim:'ms',
      bilgi:'Tek kulak için I, III ve V latanslarını gir. İstersen aynı uyaran koşullarındaki karşı kulak V latansını ve aynı kulağın I ile V amplitüdlerini ekle.',
      alan:['I. dalga','III. dalga','V. dalga','Karşı kulak V','I amplitüdü','V amplitüdü'], birimler:['ms','ms','ms','ms','µV','µV'], gerekli:3, ornek:[1.6,3.7,5.6,5.8,0.3,0.45],
      yontem:'Dalgalar arası süre = sonraki latans − önceki latans. Kulaklar arası V farkı mutlak değerdir. V/I = V amplitüdü ÷ I amplitüdü.',
      kaynak:'Hall, New Handbook of Auditory Evoked Responses (2007), ABR.',
      hesap([i,j,v,k,a,b]) {
        if (!(i>0 && i<j && j<v) || k===0) throw Error('Latanslar pozitif ve I < III < V sırasıyla artmalı.');
        const ms=x=>sayi(x)+' ms';
        const l=[['I–III',ms(j-i)],['III–V',ms(v-j)],['I–V',ms(v-i)]];
        if (k!=null) l.push(['Kulaklar arası V farkı',ms(Math.abs(v-k))]);
        if (a!=null || b!=null) {
          if (!a || !b) throw Error('V/I için her iki amplitüdü de pozitif olarak gir.');
          l.push(['V/I oranı',sayi(b/a)]);
        }
        return l;
      }
    },
    {
      ad:'ECochG', baslik:'ECochG amplitüd oranı', birim:'µV',
      bilgi:'Aynı kayıttan ve aynı baz çizgisinden ölçülen SP ve AP amplitüdlerinin mutlak değerlerini gir.',
      alan:['SP','AP'], ornek:[0.35,1.4],
      yontem:'SP/AP = SP amplitüdü ÷ AP amplitüdü. Yüzde için 100 ile çarpılır. Alan oranı ayrı bir ölçümdür.',
      kaynak:'Hall, New Handbook of Auditory Evoked Responses (2007), elektrokokleografi.',
      hesap([a,b]) {
        if (!b) throw Error('AP sıfır olduğunda oran tanımsızdır.');
        return [['SP/AP',sayi(a/b)],['Yüzde karşılığı',oran(a,b)]];
      }
    },
    {
      ad:'SD', baslik:'SD güven aralığı', birim:'kelime',
      bilgi:'Tek bir konuşmayı ayırt etme testinde sunulan ve doğru tekrarlanan kelime sayılarını gir.',
      alan:['Toplam','Doğru'], ornek:[25,20],
      yontem:'Wilson %95 güven aralığı. p = doğru / toplam, n = toplam, z ≈ 1,96. Alt ve üst sınır = [p + z²/(2n) ± z√(p(1−p)/n + z²/(4n²))] / (1 + z²/n). Bağımsız, eşit başarı olasılıklı denemeler varsayılır. İki testin kritik farkını değerlendirmez.',
      kaynak:'Wilson (1927), Probable Inference, the Law of Succession, and Statistical Inference. doi:10.1080/01621459.1927.10502953',
      hesap([n,k]) {
        if (!n || !Number.isSafeInteger(n) || !Number.isSafeInteger(k) || k>n) throw Error('Toplam pozitif, sayılar tam olmalı. Doğru sayısı toplamı geçemez.');
        const p=k/n,z=1.95996398454,t=z*z/n, m=(p+t/2)/(1+t),r=z*Math.sqrt((p*(1-p)+t/4)/n)/(1+t);
        return [['SD skoru',oran(k,n)],['%95 güven aralığı','%'+sayi(Math.max(0,m-r)*100)+' – %'+sayi(Math.min(1,m+r)*100)]];
      }
    }
  ];
  function hesapla(arac, girdiler) {
    const degerler = arac.alan.map((ad,i)=>{
      const s = String(girdiler[i] ?? '').trim();
      if (!s && i >= (arac.gerekli || arac.alan.length)) return null;
      if (!s) throw Error('Gerekli alanları doldur.');
      if (!/^(?:\d{1,9}(?:[.,]\d{1,8})?|[.,]\d{1,8})$/.test(s)) throw Error(ad+' için negatif olmayan bir sayı gir.');
      return Number(s.replace(',','.'));
    });
    return arac.hesap(degerler);
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports={araclar,hesapla}; return; }
  const sec=document.getElementById('oh-sec'), icerik=document.getElementById('oh-icerik');
  if (!sec || !icerik) return;
  function eleman(tag,metin) {
    const e=document.createElement(tag);
    if (metin!=null) e.textContent=metin;
    return e;
  }
  function dugme(ad,fn) {
    const b=eleman('button',ad);
    b.type='button'; b.addEventListener('click',fn);
    return b;
  }
  araclar.forEach((arac,index)=>{
    const panel=eleman('article');
    panel.className='card oh-panel';
    panel.hidden=index!==0;
    const b=dugme(arac.ad,()=>{
      Array.from(sec.children).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      Array.from(icerik.children).forEach(x=>x.hidden=x!==panel);
    });
    b.setAttribute('aria-pressed',String(!index)); sec.append(b);
    const alan=eleman('div'), sonuc=eleman('div'), islem=eleman('div'), yontem=eleman('details');
    alan.className='oh-alan'; sonuc.className='oh-sonuc'; islem.className='oh-islem';
    sonuc.setAttribute('role','status');
    const kutular=arac.alan.map((ad,i)=>{
      const et=eleman('label',ad+' ('+(arac.birimler?.[i] || arac.birim)+')');
      const g=eleman('input');
      g.inputMode=arac.ad==='SD'?'numeric':'decimal';
      g.placeholder=i>=arac.gerekli?'İsteğe bağlı':'—';
      g.autocomplete='off'; g.addEventListener('input',guncelle);
      et.append(g); alan.append(et); return g;
    });
    function guncelle() {
      sonuc.replaceChildren();
      const v=kutular.map(g=>g.value);
      sonuc.hidden=!v.some(Boolean);
      if (sonuc.hidden) return;
      try {
        for (const [ad,x] of hesapla(arac,v)) {
          const satir=eleman('div'); satir.append(eleman('span',ad),eleman('strong',x)); sonuc.append(satir);
        }
      } catch (e) { sonuc.textContent=e.message; }
    }
    function doldur(ornek) { kutular.forEach((g,i)=>g.value=ornek?sayi(arac.ornek[i]):''); guncelle(); }
    islem.append(dugme('Örnekle dene',()=>doldur(true)),dugme('Temizle',()=>doldur(false)));
    yontem.append(eleman('summary','Formül ve kaynak'),eleman('p',arac.yontem),eleman('small',arac.kaynak));
    panel.append(eleman('h3',arac.baslik),eleman('p',arac.bilgi),alan,islem,sonuc,yontem);
    icerik.append(panel); guncelle();
  });
})();
