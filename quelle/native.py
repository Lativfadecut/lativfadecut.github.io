# Einmal nach "npx cap add ios/android": Icon, Startbild, Hochformat, Datenschutz-Angaben
import re,glob,os
from PIL import Image,ImageDraw
T=Image.open('quelle/logo_t.png').convert('RGBA');S=(7,4,4);R='android/app/src/main/'
def bild(w,h,lw,bg=S+(255,)):
    a=Image.new('RGBA',(w,h),bg);lh=round(lw*T.height/T.width);l=T.resize((lw,lh),Image.LANCZOS);a.alpha_composite(l,((w-lw)//2,(h-lh)//2));return a
def aend(p,*paare):
    s=open(p).read()
    for a,b in paare:
        n=re.sub(a,b,s,flags=re.S)
        if n==s:raise SystemExit(f'{p}: {a} nicht gefunden')
        s=n
    open(p,'w').write(s)
bild(1024,1024,900).convert('RGB').save('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
for f in glob.glob('ios/App/App/Assets.xcassets/Splash.imageset/*.png'):
    w,h=Image.open(f).size;bild(w,h,round(w*.27)).convert('RGB').save(f,optimize=True)
for f in glob.glob(R+'res/drawable*/splash.png'):
    w,h=Image.open(f).size;bild(w,h,round(min(w,h)*.55)).convert('RGB').save(f,optimize=True)
for f in glob.glob(R+'res/mipmap-*/*.png'):
    w,h=Image.open(f).size;n=os.path.basename(f)
    if 'foreground' in n:bild(w,h,round(w*.6),(0,0,0,0)).save(f);continue
    if 'background' in n:Image.new('RGB',(w,h),S).save(f);continue
    rund='round' in n;a=bild(w,h,round(w*(.76 if rund else .86)));m=Image.new('L',(w*4,h*4),0);d=ImageDraw.Draw(m)
    d.ellipse((0,0,w*4,h*4),fill=255) if rund else d.rounded_rectangle((0,0,w*4,h*4),w*.8,fill=255);a.putalpha(m.resize((w,h),Image.LANCZOS));a.save(f)
aend(R+'res/values/ic_launcher_background.xml',(r'#[0-9A-Fa-f]{6}','#070404'))
aend(R+'AndroidManifest.xml',(r'android:launchMode="singleTask"','android:launchMode="singleTask"\n            android:screenOrientation="portrait"'))
open(R+'res/values/schwarz.xml','w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="schwarz">#070707</color>\n</resources>\n')
aend(R+'res/values/styles.xml',(r'parent="Theme.AppCompat.DayNight.NoActionBar">','parent="Theme.AppCompat.NoActionBar">\n        <item name="android:windowBackground">@color/schwarz</item>\n        <item name="android:windowLightStatusBar">false</item>'),(r'<item name="android:background">@drawable/splash</item>','<item name="windowSplashScreenBackground">#070404</item>\n        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>'))
aend('ios/App/App/Info.plist',(r'<key>CFBundleDevelopmentRegion</key>\s*<string>en</string>','<key>CFBundleDevelopmentRegion</key>\n\t<string>de</string>\n\t<key>CFBundleLocalizations</key>\n\t<array>\n\t\t<string>de</string>\n\t</array>\n\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>\n\t<key>UIUserInterfaceStyle</key>\n\t<string>Dark</string>\n\t<key>LSApplicationCategoryType</key>\n\t<string>public.app-category.lifestyle</string>'),
 ('<string>armv7</string>','<string>arm64</string>'),(r'\t<key>UISupportedInterfaceOrientations~ipad</key>.*?</array>\n',''),(r'\s*<string>UIInterfaceOrientationLandscape(Left|Right)</string>',''))
open('ios/App/App/PrivacyInfo.xcprivacy','w').write('''<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>NSPrivacyTracking</key><false/>
<key>NSPrivacyTrackingDomains</key><array/>
<key>NSPrivacyCollectedDataTypes</key><array>
'''+''.join(f'<dict><key>NSPrivacyCollectedDataType</key><string>NSPrivacyCollectedDataType{k}</string><key>NSPrivacyCollectedDataTypeLinked</key><true/><key>NSPrivacyCollectedDataTypeTracking</key><false/><key>NSPrivacyCollectedDataTypePurposes</key><array><string>NSPrivacyCollectedDataTypePurposeAppFunctionality</string></array></dict>\n' for k in('Name','EmailAddress','PhoneNumber','OtherUserContent'))+'''</array>
<key>NSPrivacyAccessedAPITypes</key><array><dict><key>NSPrivacyAccessedAPIType</key><string>NSPrivacyAccessedAPICategoryUserDefaults</string><key>NSPrivacyAccessedAPITypeReasons</key><array><string>CA92.1</string></array></dict></array>
</dict></plist>
''')
b,r='2FAD9763203C412B000D30F8','2FAD9762203C412B000D30F8';nb,nr='AA00000000000000000000B1','AA00000000000000000000F1';P='PrivacyInfo.xcprivacy'
aend('ios/App/App.xcodeproj/project.pbxproj',('developmentRegion = en;','developmentRegion = de;'),('TARGETED_DEVICE_FAMILY = "1,2";','TARGETED_DEVICE_FAMILY = 1;'),
 (r'(\t\t'+b+r' /\* config\.xml in Resources \*/ = [^\n]*\n)',r'\1\t\t'+f'{nb} /* {P} in Resources */ = {{isa = PBXBuildFile; fileRef = {nr} /* {P} */; }};\n'),
 (r'(\t\t'+r+r' /\* config\.xml \*/ = \{isa = PBXFileReference[^\n]*\n)',r'\1\t\t'+f'{nr} /* {P} */ = {{isa = PBXFileReference; lastKnownFileType = text.xml; path = {P}; sourceTree = "<group>"; }};\n'),
 (r'(\t+'+r+r' /\* config\.xml \*/,\n)',r'\1\t\t\t\t'+f'{nr} /* {P} */,\n'),(r'(\t+'+b+r' /\* config\.xml in Resources \*/,\n)',r'\1\t\t\t\t'+f'{nb} /* {P} in Resources */,\n'))
open(R+'res/drawable/ic_stat_schere.xml','w').write(open('quelle/ic_stat_schere.xml').read())
