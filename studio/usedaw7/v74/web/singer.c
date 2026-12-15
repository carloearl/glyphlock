// GlyphLock UseDAW. New score and timing module for the unmodified Flite 2.2
// CMU Kal16 voice. See the distributed voice credits for notices.
#include <math.h>
#include <string.h>
#include "flite.h"
#include "cst_diphone.h"
extern cst_voice *register_cmu_us_kal16(const char *);
static cst_voice *v;
static cst_utterance *u;
static char line[384];
static int count,nt,rendered;
static float score[256][3];
typedef struct {cst_item *item; int syl,vowel; float length;} Phone;
static Phone phones[768];
static cst_utterance *skip(cst_utterance *utterance){return utterance;}
char *lyrics(void){
 if(!v){
  flite_init();v=register_cmu_us_kal16("");
  feat_set(v->features,"f0_model_func",uttfunc_val(skip));
  feat_set(v->features,"wave_synth_func",uttfunc_val(skip));
 }
 line[0]=0;return line;
}
float *sheet(void){return &score[0][0];}
void clear_line(void){if(u)delete_utterance(u);u=NULL;count=nt=rendered=0;}
int analyze(void){
 clear_line();
 if(!v||!line[0])return 0;
 line[sizeof(line)-1]=0;
 u=flite_synth_text(line,v);
 if(!u)return 0;
 cst_item *last=NULL;
 float end=0;
 for(cst_item *p=relation_head(utt_relation(u,"Segment"));p;p=item_next(p)){
   cst_item *q=item_as(p,"SylStructure"),*s=q?item_parent(q):NULL;
   if(s && s!=last){
    if(count>=255)return -1;
    last=s;
    score[count][0]=0.25;score[count][1]=130;
    score[count][2]=item_feat_int(s,"stress")?1:0;
    ++count;
   }
   if(nt>=767)return -1;
   int vowel=strcmp(ffeature_string(p,"ph_vc"),"+")==0;
   float to=item_feat_float(p,"end");
   phones[nt++]=(Phone){p,s?count-1:-1,vowel,fmaxf(.025f,fminf(.155f,to-end))};
   end=to;
 }
 return count;
}
static void target(cst_relation *r,float t,float hz){
 cst_item *p=relation_append(r,NULL);
 item_set_float(p,"pos",t);item_set_float(p,"f0",hz);
}
int sing(void){
 if(!u||count<1||rendered)return 0;
 rendered=1;
 cst_relation *r=utt_relation_create(u,"Target");
 float t=0;
 target(r,0,score[0][1]*.945f);
 for(int j=0;j<nt;){
  const int s=phones[j].syl;
  if(s<0){
    t+= (j==0||j==nt-1)?.020f:.015f;
    item_set_float(phones[j++].item,"end",t);continue;
  }
  float d=score[s][0],f=score[s][1],start=t;
  if(!(d>=.045f&&d<=2.5f&&f>=65&&f<=420))return 0;
  int k=j;
  float con=0,vow=0;
  for(;k<nt&&phones[k].syl==s;++k){
    if(phones[k].vowel)vow+=phones[k].length;
    else con+=phones[k].length;
  }
  float consonant=vow>0?fminf(d*.55f,con*.94f):d;
  for(;j<k;++j){
    Phone p=phones[j];
    t+=p.vowel?(d-consonant)*p.length/vow:consonant*p.length/con;
    item_set_float(p.item,"end",t);
  }
  if(t>36)return 0;
  float prior=s?score[s-1][1]:f*.954f;
  target(r,start+.0001f,f*.36f+prior*.64f);
  target(r,start+fminf(.046f,d*.26f),f*1.004f);
  for(float dt=.072f;dt<d-.023f;dt+=.018f){
   float vibrato=.013f*fminf(1,fmaxf(0,(dt-.14f)*6))*sinf(33.2f*dt);
   target(r,start+dt,f*(1+vibrato-.006f*dt/d));
  }
  target(r,t-.002f,f*(s==count-1?.975f:.995f));
 }
 target(r,t+.006f,score[count-1][1]*.97f);
 diphone_synth(u);
 cst_wave *w=utt_wave(u);
 return w?w->num_samples:0;
}
short *pcm(void){return utt_wave(u)->samples;}
int cst_errmsg(const char *fmt,...){return 0;}
