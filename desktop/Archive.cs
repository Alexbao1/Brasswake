using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

namespace Brasswake {
    // Only a fixed set of saves is available to the local rendering surface.
    [ComVisible(true)]
    [Guid("B2E55FB9-7058-47AA-A387-DBF1C693F93C")]
    [InterfaceType(ComInterfaceType.InterfaceIsIDispatch)]
    public interface ISaveSlots {
        [DispId(1)] string Read(string key, bool previous);
        [DispId(2)] bool Write(string key, string value);
        [DispId(3)] bool Remove(string key);
    }

    [ComVisible(true)]
    [Guid("82E34DB7-DFC0-4A5B-8E77-0971F7E93316")]
    [ClassInterface(ClassInterfaceType.None)]
    [ComDefaultInterface(typeof(ISaveSlots))]
    public sealed class SaveSlots : ISaveSlots {
        private readonly string dir;
        public SaveSlots(string directory) {
            dir = directory;
            Directory.CreateDirectory(dir);
        }
        private string PathOf(string key) {
            switch (key) {
                case "slot.0": case "slot.1": case "slot.2": case "slot.3":
                case "slot.4": case "slot.5": case "quick": case "settings":
                    return Path.Combine(dir, key + ".json");
                default: throw new ArgumentException("存档位无效");
            }
        }
        public string Read(string key, bool previous) {
            var path = PathOf(key) + (previous ? ".bak" : "");
            if (!File.Exists(path)) return "";
            if (new FileInfo(path).Length > 24000000) throw new IOException("档案过大");
            return File.ReadAllText(path, Encoding.UTF8);
        }
        public bool Write(string key, string value) {
            if (String.IsNullOrEmpty(value) || value.Length > 6000000) return false;
            var path = PathOf(key);
            var tmp = path + ".tmp";
            if (File.Exists(path) && Read(key, false) == value) return true;
            byte[] data = new UTF8Encoding(false).GetBytes(value);
            using (var file = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None)) {
                file.Write(data, 0, data.Length);
                file.Flush(true);
            }
            // Replace on the same volume. An interrupted write leaves the live slot intact.
            if (File.Exists(path)) File.Replace(tmp, path, path + ".bak", true);
            else File.Move(tmp, path);
            return true;
        }
        public bool Remove(string key) {
            if (key == "slot.0" || key == "settings") return false;
            var path = PathOf(key);
            foreach (string suffix in new [] {".tmp", ".bak", ""})
                if (File.Exists(path + suffix)) File.Delete(path + suffix);
            return true;
        }
    }
}
