// 마우스가 있는 넓은 화면이면 PC 화면으로 보낸다
if (matchMedia('(pointer:fine) and (min-width:760px)').matches) location.replace('pc/' + location.search + location.hash);
