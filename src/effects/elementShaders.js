/**
 * 各元素的片段著色器。uniform float mode 對應 elementStyles 的 MODE。
 * 共通原則：邊緣乾淨、兩到三階色，符合遊戲的賽璐璐畫風；以挖空代替大面積半透明，內顯才畫得動。
 */
export const NOISE = `float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;

/** 由中心向外的分叉閃電；k 為條數，回傳 0..1 的亮度 */
const FORKS = `float forks(float r,float a,float k,float seed,float thin){
    float sector=(a/6.28318+.5)*k; float id=floor(sector); float f=fract(sector)-.5; float w=6.28318/k*max(r,.05);
    float s=hash(vec2(id,seed)); float reach=.45+.55*s;
    float x=f*w; float q=r*7.; float i=floor(q);
    float bend=mix(hash(vec2(i,id+seed))-.5,hash(vec2(i+1.,id+seed))-.5,fract(q))*.26*smoothstep(0.,.2,r);
    float d=abs(x-bend); float main=step(d,thin*(1.2-r))*step(r,reach);
    float b2=bend+(r-.35)*.45*(s>.5?1.:-1.); float side=step(abs(x-b2),thin*.6)*step(.35,r)*step(r,reach*.85)*step(.3,s);
    return max(main,side); }`;
/** 龜裂的石板：回傳到最近裂縫的距離與石板編號 */
const PLATES = `vec2 plates(vec2 p){ vec2 g=floor(p),f=fract(p); float d1=8.,d2=8.,id=0.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); vec2 c=o+vec2(hash(g+o),hash(g+o+7.3))*.8+.1-f; float d=dot(c,c);
      if(d<d1){ d2=d1; d1=d; id=hash(g+o+3.1); } else if(d<d2) d2=d; }
    return vec2(sqrt(d2)-sqrt(d1),id); }`;

/** 命中與落點。t 為 0..1 的進度，flat 為貼地（1）或面向鏡頭（0） */
/**
 * 圖形的外形：元素決定質感（火舌、電弧、漣漪…），這裡決定輪廓，每一招依自己的命中與施放方式選用。
 * 順序與 IMPACT_FORMS 相同。t 會被「向內收」的外形倒轉。
 */
export const IMPACT_FORMS = Object.freeze(['round', 'slash', 'pierce', 'uplift', 'implode', 'bloom', 'crown', 'crescent', 'star', 'stamp', 'quake', 'link', 'drip', 'cross', 'swirl', 'jagged', 'rays', 'pillars']);
const FORM = `vec2 form_(vec2 p,float k,float seed,inout float t){
    float a=atan(p.y,p.x); float r=length(p);
    if(k<.5) return p;
    if(k<1.5){ float g=seed>.5?.62:-.62; p=vec2(cos(g)*p.x+sin(g)*p.y,-sin(g)*p.x+cos(g)*p.y); return vec2(p.x,(p.y+(p.x*p.x-.35)*.4)*3.1); } // 斬：斜的弧形刃痕
    if(k<2.5) return vec2(p.x*(1.05+.25*p.x),p.y*(2.3+p.x*1.7)); // 刺：一端尖、一端張開
    if(k<3.5) return vec2(p.x*(1.5+max(0.,p.y+.7)*1.7),p.y*.98); // 挑：由寬底收成向上的尖
    if(k<4.5){ t=1.-t; t=mix(.12,.9,t); return p*1.15; } // 收：由外向內塌
    if(k<5.5) return p*(1.32+.42*cos(a*5.+1.57)); // 綻：五瓣
    if(k<6.5){ if(p.y<-.3) return vec2(2.); return vec2(p.x*1.05,(p.y+.3)*1.)*(1.2+.45*cos(a*8.)); } // 冠：只有上半，尖端朝上
    if(k<7.5){ if(length(p-vec2(.42,.2))<.56) return vec2(2.); return p; } // 月牙
    if(k<8.5) return p*(1.02+.95*pow(abs(sin(a*2.)),.7)); // 星：四芒
    if(k<9.5) return p*(max(abs(p.x),abs(p.y))/max(r,.001))*1.42; // 印：方框
    if(k<10.5) return vec2(p.x,(p.y+.42)*2.7); // 震：壓扁在腳邊的寬圈
    if(k<11.5) return vec2(abs(p.x)-.5,p.y)*2.05; // 連：兩個相扣的環
    if(k<12.5) return vec2(p.x*(1.5+max(0.,.7-p.y)*1.7),p.y*.98); // 落：向下的水滴
    if(k<13.5){ float g=min(abs(p.x),abs(p.y)); return vec2(max(abs(p.x),abs(p.y)),g*2.6); } // 十字
    if(k<14.5){ a+=r*2.6-t*1.5; r*=1.12+.22*sin(a*3.); return vec2(cos(a),sin(a))*r; } // 渦
    if(k<15.5){ float q=floor((a/6.28318+.5)*11.); return p*(1.02+.62*fract(sin(q*12.99+seed*7.)*437.5)); } // 碎：參差的缺角
    if(k<16.5) return p*(1.02+.7*abs(sin(a*4.))); // 八道光芒
    vec2 q=vec2(abs(p.x)-.52,abs(p.y)-.52); return q*2.15; // 四柱
  }`;

export const IMPACT_FRAGMENT = `varying vec2 vUv; uniform float mode; uniform float form; uniform float phase; uniform float seed; uniform float flat_; uniform float size; uniform vec3 color; uniform vec3 light; ${NOISE} ${FORKS} ${FORM}
  void main(){
    float t=phase; vec2 p=form_(vUv*2.-1.,form,seed,t); float r=length(p); if(r>1.) discard; float a=atan(p.y,p.x); float out_=1.-(1.-t)*(1.-t)*(1.-t); float al=0.; vec3 c=light; float w1=min(1.,1.3/size); // 線條粗細以公尺計，範圍再大也不會變粗
    if(mode<.5){ float R=.25+.72*out_; al=step(abs(r-R),.09*(1.-t))*(1.-t); }
    else if(mode<1.5){ // 火：爆燃的火球向外翻，邊緣是火舌，由內而外燒空
      float k=13.; float lick=noise(vec2(a*1.6+seed*9.,2.))-.5; float q=(a/6.28318+.5)*k+sin(r*9.-t*6.+seed*6.)*.45+lick*1.4; float id=mod(floor(q),k); float f=abs(fract(q)-.5)*2.; float len=.25+.75*hash(vec2(id,seed));
      float R=.2+.42*out_+lick*.12; if(flat_>.5) R+=.12*(1.-w1); float tip=R+.46*w1*len*pow(1.-f,1.5)*(1.-t*.3); float hole=mix(R*.82,R*(.35+.75*t),w1)-.12*w1*(1.-f)*len; float n=noise(vec2(q*3.,r*9.-t*9.));
      al=step(r,tip)*step(hole,r)*step(t*1.25-.35,n); c=mix(light,color,step(hole+(tip-hole)*(.42-.3*t),r)); if(t<.2) c=mix(vec3(1.),c,t*5.); }
    else if(mode<2.5){ // 風：三道旋臂甩出去，越來越細
      float s=fract(a/6.28318*3.+pow(r,.7)*1.5-t*1.3+seed); float width=.34*(1.-t)*(1.-r*.55);
      float inside=.08+.6*out_; al=step(s,width)*step(inside-.35,r)*step(r,.35+.65*out_)*(1.-t*.5);
      al=max(al,step(fract(s+.5),width*.3)*step(inside,r)*.8); c=mix(color,light,step(s,width*.45)); }
    else if(mode<3.5){ // 雷：分叉閃電，閃爍三次就沒了
      float flick=floor(t*7.); float f=forks(r,a,flat_>.5?9.:7.,seed+flick,.055*w1*(1.-t*.6)); float core=step(r,.2*w1*(1.-t*2.2));
      al=max(f*step(.18,hash(vec2(flick,seed))+.4*(1.-t)),core); c=mix(light,vec3(1.),.55); if(f<.5&&core<.5){ al=smoothstep(.55,.0,r)*.4*(1.-t); c=color; } }
    else if(mode<4.5){ // 水：漣漪一圈接一圈，外緣是濺起的水冠
      float wob=sin(a*8.+seed*9.)*.03; float R=.24+.62*out_+wob; float body=step(abs(r-R),(.085*(1.-t)+.012)*w1);
      float second=step(abs(r-(R-.24*w1)),(.045*(1.-t)+.006)*w1)*step(.15,t); float third=step(abs(r-(R-.42*w1)),(.025*(1.-t)+.004)*w1)*step(.35,t);
      float teeth=step(r,R+.2*w1*(1.-t)*pow(abs(sin(a*7./w1+seed*5.)),3.))*step(R,r);
      al=max(max(body,teeth),max(second,third)*.8)*(1.-t*t); c=mix(color,light,max(step(r,R-.02),teeth*.6)); if(t<.3) al=max(al,step(r,.26*w1*(1.-t*3.))); }
    else if(mode<5.5){
      if(flat_>.5){ // 土（貼地）：地面裂開，裂縫最後才癒合
        float dark=forks(r,a,8.,seed,.08*w1*(1.-t*t)); float glow=forks(r,a,8.,seed,.034*w1*(1.-t)); float rim=step(abs(r-(.3+.6*out_)),.06*w1*(1.-t));
        al=max(dark*step(r,.2+1.2*out_),rim*.8); c=mix(vec3(.2,.14,.11),color,max(glow,rim)); }
      else { // 土（命中）：多角形的碎裂塊，邊是直的
        float k=13.; float q=(a/6.28318+.5)*k; float id=floor(q); float f=abs(fract(q)-.5)*2.; float h=hash(vec2(id,seed)); float mid=(.3+.45*h)*(.3+.7*out_); float half_=.13*(.5+h)*(1.-t*.6); float d=abs(r-mid)/half_+f*1.15;
        al=step(d,1.); c=d>.72?color*.45:mix(color*.8,light,step(r,mid)*.8); float ring=step(abs(r-(.2+.72*out_)),.035*(1.-t)); if(ring>al){ al=ring; c=mix(color,vec3(1.),.4); } }
    }
    else { // 物理：極細的衝擊波，加上交叉的斬痕
      float R=.2+.78*out_; al=step(abs(r-R),(.028*(1.-t)+.006)*max(w1,.5)); al=max(al,step(abs(r-R*.82),.012)*step(.1,t)*.7); c=vec3(1.);
      if(flat_<.5){ for(int i=0;i<2;i++){ float ang=(i==0?.55:-.75)+seed; vec2 q=vec2(cos(ang)*p.x+sin(ang)*p.y,-sin(ang)*p.x+cos(ang)*p.y); float w=.085*(1.-abs(q.x))*(1.-t)*(1.-t); al=max(al,step(abs(q.y),w)*step(abs(q.x),.35+.65*out_)); if(abs(q.y)>w*.45&&abs(q.y)<w) c=light; } }
      else { float s=fract(a/6.28318*22.+seed); al=max(al,step(s,.1)*step(R-.24,r)*step(r,R)*(1.-t)); }
      al*=1.-t*t; }
    if(al<.02) discard; gl_FragColor=vec4(c,al);
    #include <colorspace_fragment>
  }`;

/** 地面持續區域。外圍的實線是判定範圍，六種元素都一樣清楚 */
export const ZONE_FRAGMENT = `varying vec2 vUv; uniform float mode; uniform float time; uniform float fade; uniform float size; uniform vec3 color; uniform vec3 light; ${NOISE} ${FORKS} ${PLATES}
  void main(){
    vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float a=atan(p.y,p.x); float al=.14; vec3 c=color; float rim=smoothstep(.9,.97,r);
    if(mode<1.5){ // 火：翻滾的火焰，邊緣燒得最旺
      float n=noise(p*5.+vec2(0.,-time*1.6))*.6+noise(p*11.+vec2(time,-time*2.))*.4;
      al=max(al,smoothstep(.42,.72,n+smoothstep(.55,1.,r)*.22)*.8); c=mix(color,light,smoothstep(.62,.85,n)); }
    else if(mode<2.5){ // 風：向中心旋入的流線
      float s=fract(a/6.28318*5.+pow(r,.6)*2.2+time*.9); float q=fract(a/6.28318*8.+pow(r,.6)*3.1+time*1.5);
      float main=step(s,.2*r+.05); float thin=step(q,.07); al=max(al*.7,max(main*.75,thin*.6)*smoothstep(.08,.3,r)); c=mix(color,light,max(step(s,.08*r+.02),thin)); }
    else if(mode<3.5){ // 雷：電弧每一瞬間換一條路，中間是暗的
      float beat=floor(time*11.); float f=forks(r,a,6.,beat,.03); float g=forks(r,a+1.,5.,beat+40.,.02); float node=step(.985,hash(floor(p*size*5.)+beat));
      al=max(.13+.08*step(.5,hash(vec2(beat,2.))),max(max(f,g),node)); c=mix(color*.7,mix(light,vec3(1.),.6),max(max(f,g),node)); }
    else if(mode<4.5){ // 水：漣漪向外推，水面有晃動的光紋
      float wob=noise(p*4.+time*.6)*.12; float turns=max(3.2,size*1.1); float w=fract((r+wob)*turns-time*.75); float ripple=step(w,.1)+step(abs(w-.24),.02);
      float caustic=smoothstep(.07,.0,abs(noise(p*size*1.7+vec2(time*.5,-time*.35))-.5)); al=max(.42,max(ripple*.85,caustic*.75)); c=mix(color,light,max(ripple,caustic*.8)); }
    else if(mode<5.5){ // 土：龜裂錯開的石板，不會流動，裂縫透出光
      vec2 v=plates(p*size*1.25+9.); float crack=step(v.x,.07); float edge=step(v.x,.13); float pulse=.55+.45*sin(time*4.+v.y*6.);
      al=max(.5,edge*.9); c=mix(color*(.55+v.y*.3),vec3(.2,.14,.11),edge); c=mix(c,mix(color,light,pulse),crack); }
    else { // 物理：一道道斬痕與往外震開的氣環
      float ring=step(abs(r-fract(time*1.3)),.018); float cut=0.;
      for(int i=0;i<5;i++){ float k=float(i)*7.+floor(time*7.+float(i)*.4)*3.; float ang=hash(vec2(k,1.))*3.14159; vec2 o=vec2(hash(vec2(k,2.)),hash(vec2(k,3.)))-.5; vec2 q=p-o; q=vec2(cos(ang)*q.x+sin(ang)*q.y,-sin(ang)*q.x+cos(ang)*q.y); cut=max(cut,step(abs(q.y),.03*(1.-abs(q.x)*1.5))*step(abs(q.x),.66)); }
      al=max(.12,max(ring*.7,cut)); c=mix(color,vec3(1.),max(cut,ring)); }
    c=mix(c,color,rim*.6); gl_FragColor=vec4(c,max(al,rim*.9)*fade);
    #include <colorspace_fragment>
  }`;

/** 貼地前進的氣刃與浪牆。vUv.x 沿寬度、vUv.y 由下往上 */
export const WAVE_FRAGMENT = `varying vec2 vUv; uniform float mode; uniform float time; uniform vec3 color; uniform vec3 light; ${NOISE}
  void main(){
    float x=vUv.x, y=vUv.y; float ends=smoothstep(0.,.1,x)*smoothstep(1.,.9,x); float al=0.; vec3 c=color;
    if(mode<1.5){ float n=noise(vec2(x*9.,y*3.-time*7.))*.65+noise(vec2(x*20.,y*6.-time*11.))*.35;
      al=smoothstep(1.02,.35,y+n*.45-.1)*ends; c=mix(color,mix(light,vec3(1.),.3),smoothstep(.75,.15,y+n*.5-.1)); }
    else if(mode<2.5){ // 風刃：弧形的刃口與後方的流線
      float arch=.92-pow(abs(x-.5)*2.,2.)*.5; float edge=step(abs(y-arch),.045+.05*ends); float s=fract(y*5.+x*1.4-time*5.); float lines=step(s,.2)*step(y,arch-.06);
      al=max(edge,lines*.75)*ends; c=mix(color,light,max(edge,step(s,.08))); }
    else if(mode<3.5){ // 雷牆：一根根直立的閃電，彼此橫向放電
      float beat=floor(time*16.); float k=x*9.; float id=floor(k); float q=y*6.; float i=floor(q); float bend=mix(hash(vec2(i,id+beat)),hash(vec2(i+1.,id+beat)),fract(q))*.7+.15;
      float d=abs(fract(k)-bend); float h=.55+.45*hash(vec2(id,beat+3.)); float bolt=step(d,.1)*step(y,h); float row=(floor(hash(vec2(beat,5.))*4.)+.5)/5.; float arc=step(abs(y-row-(hash(vec2(floor(x*24.),beat))-.5)*.14),.022);
      al=max(max(bolt,arc),smoothstep(.45,.0,d)*.3*step(y,h))*ends; c=mix(color,mix(light,vec3(1.),.6),max(bolt,arc)); }
    else if(mode<4.5){ // 水浪：實心的水體，上緣捲起白沫
      float crest=.78+sin(x*11.+time*7.)*.07+sin(x*23.-time*9.)*.04-pow(abs(x-.5)*2.,2.)*.3; float foam=step(crest-.13-noise(vec2(x*18.,time*5.))*.1,y); float flow=step(.62,noise(vec2(x*16.,y*3.+time*5.)));
      al=step(y,crest)*mix(.78,1.,foam)*step(.02,ends); c=mix(color,light,max(foam,flow*.45)); if(foam>.5&&y>crest-.06) c=vec3(1.); }
    else if(mode<5.5){ // 岩壁：高低不一的尖岩，兩面明暗
      float k=x*7.; float id=floor(k); float f=fract(k)-.5; float h=(.55+.45*hash(vec2(id,3.)))*(1.-pow(abs(x-.5)*2.,2.)*.45)*(.9+.1*sin(time*30.+id*2.)); float top=h*(1.-abs(f)*1.15);
      al=step(y,top); vec3 stone=mix(vec3(.4,.31,.24),color,.35); c=f<0.?stone*1.25:stone*.72; if(y>top-.07) c=mix(light,color,.4); if(y<.1) c*=.7; }
    else { // 氣刃：只有薄薄的刃口，後面跟著兩道殘影
      float arch=.9-pow(abs(x-.5)*2.,2.)*.6; float w=.06*ends; float e0=step(abs(y-arch),w); float e1=step(abs(y-arch+.2),w*.55)*.6; float e2=step(abs(y-arch+.36),w*.35)*.35; float haze=step(y,arch)*step(arch-.45,y)*.12;
      al=max(max(e0,e1),max(e2,haze))*step(.01,ends); c=mix(light,vec3(1.),e0); }
    if(al<.02) discard; gl_FragColor=vec4(c,al);
    #include <colorspace_fragment>
  }`;

/** 刀光。behind 為離刀鋒多遠（0 在最前面）、y 由內到外；外緣永遠等於實際攻擊距離 */
export const SLASH_FRAGMENT = `uniform float mode; uniform float time; uniform float head; uniform float fade; uniform vec3 color; varying vec2 vUv; ${NOISE}
  float crescent(float behind,float x,float y,float reach,float outer){
    float tail=1.-smoothstep(0.,reach,behind); float inner=mix(.93,.35,pow(max(tail,0.),.8)); float taper=sin(clamp(x,0.,1.)*3.14159); inner=mix(.97,inner,smoothstep(0.,.5,taper))*outer;
    return smoothstep(inner,inner+.05,y)*step(y,outer)*step(.001,tail); }
  void main(){
    float x=vUv.x, y=vUv.y; float behind=head-x; if(behind<0.) discard; float tail=1.-smoothstep(0.,.85,behind); vec3 white=vec3(1.,.98,.92); float al=0.; vec3 c=color; float edge=smoothstep(.86,.95,y);
    if(mode<1.5){ // 火：尾端燒成一縷縷火舌
      float n=noise(vec2(x*15.+time*5.,y*3.5-x*4.))*.65+noise(vec2(x*36.+time*9.,y*7.-x*9.))*.35; float body=crescent(behind,x,y,.95,1.); float heat=tail*1.05-(.96-y)*.75; al=body*step(n,heat+.12); c=mix(color,vec3(1.,.86,.5),step(n,heat-.18)); c=mix(c,white,step(n,heat-.42)); }
    else if(mode<2.5){ // 風：好幾條平行的流線，沒有實心的面
      float band=crescent(behind,x,y,1.05,1.); float s=fract(y*7.+behind*1.2); float line=step(s,.12+.34*tail); float rim=step(.955,y); al=band*max(line,rim)*(.3+.7*tail); c=mix(color,white,max(rim,step(s,.13)*.7)); }
    else if(mode<3.5){ // 雷：鋸齒狀的刃，斷斷續續
      float q=x*15.; float i=floor(q); float z=mix(hash(vec2(i,floor(time*20.))),hash(vec2(i+1.,floor(time*20.))),fract(q)); float mid=.9-z*.24*min(1.,behind*6.+.25); float d=abs(y-mid); float gap=step(.16,hash(vec2(floor(x*22.),floor(time*20.)))+tail*.35);
      float second=.72-hash(vec2(i+9.,floor(time*20.)))*.3; al=max(step(d,.05+.05*tail)*gap,step(abs(y-mix(second,.7,fract(q))),.022)*step(.25,tail)); al=max(al,smoothstep(.28,.0,d)*.4*tail)*step(.02,tail); c=mix(color,vec3(1.),step(d,.045)); }
    else if(mode<4.5){ // 水：厚而滑順的水刃，內緣起伏、外緣有白沫
      float wave=sin(x*24.-time*10.)*.035; float body=crescent(behind,x,y+wave,.95,1.); float foam=step(.9-noise(vec2(x*30.,time*8.))*.07,y); float flow=step(.6,noise(vec2(x*8.-time*6.,y*14.))); al=body*mix(.72,1.,foam)*(.3+.7*tail); c=mix(color,white,max(foam,flow*.35)); }
    else if(mode<5.5){ // 土：一塊塊厚重的岩片，不透明
      float i=floor(x*13.); float k=hash(vec2(i,4.)); float inner=mix(.9,.36+k*.22,tail); float cell=abs(fract(x*13.)-.5); al=step(inner,y)*step(y,1.-k*.05)*step(cell,.46)*step(.12+k*.35,tail+.12); vec3 stone=mix(vec3(.45,.35,.26),color,.55); c=stone*(k>.5?1.15:.8); if(y>.9) c=mix(color,white,.55); }
    else { // 物理：一道極銳利的白刃，後面跟著兩道殘影
      float a0=crescent(behind,x,y,.6,1.); float a1=crescent(behind-.1,x,y,.5,.86)*step(.1,behind); float a2=crescent(behind-.2,x,y,.4,.72)*step(.2,behind); float k0=a0*step(1.-.17*tail,y); float k1=a1*step(1.-.13*tail,y/.86); float k2=a2*step(1.-.1*tail,y/.72); float air=a0*step(.985,fract(y*9.+.5))*.5; al=max(max(k0,k1*.6),max(k2*.35,max(air,a0*.1))); c=mix(color,vec3(1.),max(k0,k1*.5)); }
    al*=fade; if(al<.01) discard; gl_FragColor=vec4(c,al);
    #include <colorspace_fragment>
  }`;
