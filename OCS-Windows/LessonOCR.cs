using System;
using System.Threading.Tasks;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;

// Local Windows OCR. No disk cache or HTTP. Only the lower strip of a video.
static class LessonOCR {
    static OcrEngine engine;
    static bool busy;
    static int BigEndian(byte[] bytes, int at) {
        return (bytes[at]<<24)|(bytes[at+1]<<16)|(bytes[at+2]<<8)|bytes[at+3];
    }
    public static async Task<string> Read(string data) {
        if(busy||data.Length>1800000||!data.StartsWith("iVBORw0KGgo"))return "";
        busy=true;
        try {
            var bytes=Convert.FromBase64String(data);
            if(bytes.Length<33||BigEndian(bytes,16)!=1708||BigEndian(bytes,20)!=308)return "";
            if(engine==null)engine=OcrEngine.TryCreateFromUserProfileLanguages();
            if(engine==null)return "";
            using(var stream=new InMemoryRandomAccessStream()){
                using(var writer=new DataWriter(stream)){
                    writer.WriteBytes(bytes);
                    var store=writer.StoreAsync();
                    while(store.Status==Windows.Foundation.AsyncStatus.Started)await Task.Delay(15);
                    store.GetResults();writer.DetachStream();
                }
                stream.Seek(0);
                var decoding=BitmapDecoder.CreateAsync(BitmapDecoder.PngDecoderId,stream);
                while(decoding.Status==Windows.Foundation.AsyncStatus.Started)await Task.Delay(15);
                var decoder=decoding.GetResults();
                var img=decoder.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8,BitmapAlphaMode.Premultiplied);
                while(img.Status==Windows.Foundation.AsyncStatus.Started)await Task.Delay(15);
                using(var image=img.GetResults()){
                    var op=engine.RecognizeAsync(image);
                    while(op.Status==Windows.Foundation.AsyncStatus.Started)await Task.Delay(15);
                    return op.GetResults().Text.Replace(" ","");
                }
            }
        }catch{return "";}
        finally{busy=false;}
    }
}
