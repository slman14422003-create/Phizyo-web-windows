import os,subprocess,tempfile,urllib.request
BASE='https://github.com/google/fonts/raw/main/ofl/'
OUT='fonts'
LATIN='U+0020-007E,U+00A0-017F,U+0218-021B,U+02C6,U+02DA,U+02DC,U+2013-2014,U+2018-201E,U+2022,U+2026,U+20AC,U+20BA,U+2122,U+2212,U+00B7'
ARABIC='U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200F,U+0660-0669,U+066A-066C,U+06F0-06F9'
CSS_LATIN='U+0000-017F,U+0218-021B,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+20BA,U+2122,U+2212'
CSS_ARABIC='U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200F'
os.makedirs(OUT,exist_ok=True)
tmp=tempfile.gettempdir()
def get(url,name):
    if not url.startswith('https://'):raise ValueError(url)
    dst=os.path.join(tmp,name)
    urllib.request.urlretrieve(url,dst)
    return dst
def subset(src,rng,dst):
    subprocess.check_call(['pyftsubset',src,f'--unicodes={rng}','--flavor=woff2','--layout-features=*',f'--output-file={dst}'])
css=[]
inter=get(BASE+'inter/Inter%5Bopsz%2Cwght%5D.ttf','Inter.ttf')
subset(inter,LATIN,os.path.join(OUT,'inter-latin.woff2'))
css.append('@font-face{font-family:"Inter";font-style:normal;font-weight:100 900;font-display:swap;src:url(../fonts/inter-latin.woff2) format("woff2");unicode-range:%s}'%CSS_LATIN)
for w,f in [(400,'Regular'),(500,'Medium'),(600,'SemiBold'),(700,'Bold')]:
    src=get(BASE+f'ibmplexsansarabic/IBMPlexSansArabic-{f}.ttf',f'plex-{f}.ttf')
    dst=f'ibm-plex-arabic-{w}.woff2'
    subset(src,ARABIC,os.path.join(OUT,dst))
    css.append('@font-face{font-family:"IBM Plex Sans Arabic";font-style:normal;font-weight:%d;font-display:swap;src:url(../fonts/%s) format("woff2");unicode-range:%s}'%(w,dst,CSS_ARABIC))
open('css/fonts.css','w',encoding='utf8').write('\n'.join(css)+'\n')
print('done')
