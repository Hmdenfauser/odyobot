/* Tanıtım sayfası açılmadan önce (<head>): kimin doğrudan uygulamaya gideceğine karar verir (2026-12-03).
   - Ana ekrana eklenmiş uygulama (eski simgeler "./" adresini açar) → uygulama.html
   - Eski paylaşılmış bağlantılar (ör. odyobot.com/#vakalarim) → uygulama.html#vakalarim
   Tanıtım sayfasının kendi bölüm bağlantıları (#ozellikler, #kurulum…) burada kalır. */
(function () {
  var BOLUMLER = ['', '#', '#ozellikler', '#kurulum', '#sss', '#iletisim', '#geri-bildirim', '#ana-icerik'];
  var h = location.hash || '';
  var uygulamaModu = false;
  try { uygulamaModu = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; } catch (e) {}
  if (uygulamaModu || BOLUMLER.indexOf(h) < 0) location.replace('uygulama.html' + h);
})();
