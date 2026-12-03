using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace OppiInnovationApi.Services;

public static class PayloadEncryption
{
    private const string SharedSecret = "OPPI_ANNUAL_AWARDS_2026_AUTH_PAYLOAD_KEY_V1";
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    public static T? DecryptPayload<T>(string? encryptedPayload) where T : class
    {
        if (string.IsNullOrWhiteSpace(encryptedPayload)) return null;

        try
        {
            string json;
            if (encryptedPayload.StartsWith("v1:", StringComparison.Ordinal))
            {
                var raw = Convert.FromBase64String(encryptedPayload[3..]);
                if (raw.Length < 12 + 16) return null;

                var iv = raw[..12];
                var tag = raw[^16..];
                var ciphertext = raw[12..^16];
                var plaintext = new byte[ciphertext.Length];

                var key = SHA256.HashData(Encoding.UTF8.GetBytes(SharedSecret));
                using var aes = new AesGcm(key, 16);
                aes.Decrypt(iv, ciphertext, tag, plaintext);
                json = Encoding.UTF8.GetString(plaintext);
            }
            else if (encryptedPayload.StartsWith("v2:", StringComparison.Ordinal))
            {
                var raw = Convert.FromBase64String(encryptedPayload[3..]);
                if (raw.Length <= 16) return null;

                var secretBytes = Encoding.UTF8.GetBytes(SharedSecret);
                var nonce = raw[..16];
                var cipher = raw[16..];
                var plaintext = new byte[cipher.Length];

                int state = 0x5a;
                for (int i = 0; i < cipher.Length; i++)
                {
                    byte k = (byte)((secretBytes[i % secretBytes.Length] ^ nonce[i % nonce.Length] ^ ((i * 31 + state) & 0xff)) & 0xff);
                    plaintext[i] = (byte)(cipher[i] ^ k);
                    state = (state + nonce[i % nonce.Length] + 17) & 0xff;
                }
                json = Encoding.UTF8.GetString(plaintext);
            }
            else
            {
                return null;
            }

            return JsonSerializer.Deserialize<T>(json, JsonOpts);
        }
        catch
        {
            return null;
        }
    }
}
