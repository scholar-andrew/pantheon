// Pantheon LZMA ("LZMA alone" / .lzma) decoder, compiled at run time by the helper (Add-Type).
// Used only to read Digital Extremes' Public Export index (index_<lang>.txt.lzma, a few hundred bytes).
// Written from the public-domain LZMA specification (Igor Pavlov's LZMA SDK). No file or network access.
// Refuses: bad properties, outputs larger than the caller's limit. Stops cleanly at the end of input
// when the header gives no size (DE's index has no end marker).
using System;
using System.IO;

namespace Pantheon
{
    public static class Lzma
    {
        const int kNumStates = 12;
        const int kNumPosBitsMax = 4;
        const int kNumLenToPosStates = 4;
        const int kNumAlignBits = 4;
        const int kStartPosModelIndex = 4;
        const int kEndPosModelIndex = 14;
        const int kNumFullDistances = 1 << (kEndPosModelIndex >> 1);
        const int kMatchMinLen = 2;

        sealed class RangeDecoder
        {
            readonly byte[] buf; int pos; public uint Range; public uint Code; public bool Overrun;
            public RangeDecoder(byte[] data, int start)
            {
                buf = data; pos = start; Range = 0xFFFFFFFF; Code = 0;
                for (int i = 0; i < 5; i++) Code = (Code << 8) | NextByte();
            }
            uint NextByte() { if (pos < buf.Length) return buf[pos++]; Overrun = true; return 0; }
            public bool AtEnd { get { return pos >= buf.Length; } }
            void Normalize() { if (Range < (1u << 24)) { Range <<= 8; Code = (Code << 8) | NextByte(); } }
            public uint DecodeDirect(int numBits)
            {
                uint res = 0;
                for (; numBits > 0; numBits--)
                {
                    Range >>= 1; Code -= Range; uint t = 0u - (Code >> 31); Code += Range & t;
                    Normalize(); res = (res << 1) + (t + 1);
                }
                return res;
            }
            public uint DecodeBit(ushort[] probs, int index)
            {
                uint p = probs[index]; uint bound = (Range >> 11) * p; uint symbol;
                if (Code < bound) { p += ((1u << 11) - p) >> 5; Range = bound; symbol = 0; }
                else { p -= p >> 5; Code -= bound; Range -= bound; symbol = 1; }
                probs[index] = (ushort)p; Normalize(); return symbol;
            }
        }

        static ushort[] NewProbs(int n) { var a = new ushort[n]; for (int i = 0; i < n; i++) a[i] = 1024; return a; }

        static uint BitTree(RangeDecoder rc, ushort[] probs, int offset, int numBits)
        {
            uint m = 1;
            for (int i = 0; i < numBits; i++) m = (m << 1) + rc.DecodeBit(probs, offset + (int)m);
            return m - ((uint)1 << numBits);
        }

        static uint BitTreeReverse(RangeDecoder rc, ushort[] probs, int offset, int numBits)
        {
            uint m = 1, symbol = 0;
            for (int i = 0; i < numBits; i++)
            {
                uint bit = rc.DecodeBit(probs, offset + (int)m); m = (m << 1) + bit; symbol |= bit << i;
            }
            return symbol;
        }

        sealed class LenDecoder
        {
            readonly ushort[] choice = NewProbs(2);
            readonly ushort[] low = NewProbs(1 << (kNumPosBitsMax + 3));
            readonly ushort[] mid = NewProbs(1 << (kNumPosBitsMax + 3));
            readonly ushort[] high = NewProbs(1 << 8);
            public uint Decode(RangeDecoder rc, int posState)
            {
                if (rc.DecodeBit(choice, 0) == 0) return BitTree(rc, low, posState << 3, 3);
                if (rc.DecodeBit(choice, 1) == 0) return 8 + BitTree(rc, mid, posState << 3, 3);
                return 16 + BitTree(rc, high, 0, 8);
            }
        }

        public static byte[] Decode(byte[] input, long maxOutput)
        {
            if (input == null || input.Length < 13) throw new InvalidDataException("LZMA data too short");
            int d = input[0];
            if (d >= 9 * 5 * 5) throw new InvalidDataException("Bad LZMA properties");
            int lc = d % 9; d /= 9; int lp = d % 5; int pb = d / 5;
            uint dictSize = BitConverter.ToUInt32(input, 1);
            long unpackSize = BitConverter.ToInt64(input, 5);
            bool sizeKnown = unpackSize >= 0;
            if (sizeKnown && unpackSize > maxOutput) throw new InvalidDataException("LZMA output larger than allowed");
            if (dictSize < 4096) dictSize = 4096;

            var rc = new RangeDecoder(input, 13);
            var output = new MemoryStream();
            var window = new byte[Math.Min((long)dictSize, Math.Max(maxOutput, 4096))];
            long total = 0; int winPos = 0; bool winFull = false;

            var literal = NewProbs(0x300 << (lc + lp));
            var isMatch = NewProbs(kNumStates << kNumPosBitsMax);
            var isRep = NewProbs(kNumStates);
            var isRepG0 = NewProbs(kNumStates);
            var isRepG1 = NewProbs(kNumStates);
            var isRepG2 = NewProbs(kNumStates);
            var isRep0Long = NewProbs(kNumStates << kNumPosBitsMax);
            var posSlot = NewProbs(kNumLenToPosStates << 6);
            var posDecoders = NewProbs(1 + kNumFullDistances - kEndPosModelIndex);
            var alignDecoder = NewProbs(1 << kNumAlignBits);
            var lenDecoder = new LenDecoder();
            var repLenDecoder = new LenDecoder();
            uint rep0 = 0, rep1 = 0, rep2 = 0, rep3 = 0; int state = 0;
            int pbMask = (1 << pb) - 1; int lpMask = (1 << lp) - 1;

            Func<uint, byte> getByte = dist => {
                int i = winPos - (int)dist; if (i < 0) i += window.Length; return window[i];
            };
            Action<byte> putByte = b => {
                window[winPos++] = b; if (winPos == window.Length) { winPos = 0; winFull = true; }
                output.WriteByte(b); total++;
            };

            while (!sizeKnown || total < unpackSize)
            {
                if (!sizeKnown && rc.AtEnd && rc.Code == 0) break;
                if (rc.Overrun) { if (sizeKnown) throw new InvalidDataException("LZMA data ended early"); break; }
                if (total > maxOutput) throw new InvalidDataException("LZMA output larger than allowed");
                int posState = (int)total & pbMask;
                if (rc.DecodeBit(isMatch, (state << kNumPosBitsMax) + posState) == 0)
                {
                    byte prev = (total > 0) ? getByte(1) : (byte)0;
                    int litState = ((((int)total) & lpMask) << lc) + (prev >> (8 - lc));
                    int baseIdx = 0x300 * litState; uint symbol = 1;
                    if (state >= 7)
                    {
                        uint matchByte = getByte(rep0 + 1);
                        do
                        {
                            uint matchBit = (matchByte >> 7) & 1; matchByte <<= 1;
                            uint bit = rc.DecodeBit(literal, baseIdx + (int)(((1 + matchBit) << 8) + symbol));
                            symbol = (symbol << 1) | bit;
                            if (matchBit != bit) break;
                        } while (symbol < 0x100);
                    }
                    while (symbol < 0x100) symbol = (symbol << 1) | rc.DecodeBit(literal, baseIdx + (int)symbol);
                    putByte((byte)(symbol - 0x100));
                    state = state < 4 ? 0 : (state < 10 ? state - 3 : state - 6);
                    continue;
                }
                uint len;
                if (rc.DecodeBit(isRep, state) != 0)
                {
                    if (total == 0) throw new InvalidDataException("Bad LZMA stream");
                    if (!sizeKnown && rc.AtEnd && rep0 >= total && !winFull) break;
                    if (rc.DecodeBit(isRepG0, state) == 0)
                    {
                        if (rc.DecodeBit(isRep0Long, (state << kNumPosBitsMax) + posState) == 0)
                        {
                            state = state < 7 ? 9 : 11; putByte(getByte(rep0 + 1)); continue;
                        }
                    }
                    else
                    {
                        uint dist;
                        if (rc.DecodeBit(isRepG1, state) == 0) dist = rep1;
                        else
                        {
                            if (rc.DecodeBit(isRepG2, state) == 0) dist = rep2;
                            else { dist = rep3; rep3 = rep2; }
                            rep2 = rep1;
                        }
                        rep1 = rep0; rep0 = dist;
                    }
                    len = repLenDecoder.Decode(rc, posState);
                    state = state < 7 ? 8 : 11;
                }
                else
                {
                    rep3 = rep2; rep2 = rep1; rep1 = rep0;
                    len = lenDecoder.Decode(rc, posState);
                    state = state < 7 ? 7 : 10;
                    int lenState = (int)Math.Min(len, (uint)(kNumLenToPosStates - 1));
                    uint slot = BitTree(rc, posSlot, lenState << 6, 6);
                    if (slot < 4) rep0 = slot;
                    else
                    {
                        int numDirectBits = (int)((slot >> 1) - 1);
                        uint dist = (2 | (slot & 1)) << numDirectBits;
                        if (slot < kEndPosModelIndex)
                            dist += BitTreeReverse(rc, posDecoders, (int)(dist - slot), numDirectBits);
                        else
                        {
                            dist += rc.DecodeDirect(numDirectBits - kNumAlignBits) << kNumAlignBits;
                            dist += BitTreeReverse(rc, alignDecoder, 0, kNumAlignBits);
                        }
                        rep0 = dist;
                        if (rep0 == 0xFFFFFFFF) break; // end marker
                    }
                    if (rep0 >= total && !winFull)
                    {
                        // With no size and no end marker, the last input bits decode as noise: stop there.
                        if (!sizeKnown && rc.AtEnd) break;
                        throw new InvalidDataException("Bad LZMA distance");
                    }
                }
                len += kMatchMinLen;
                for (uint i = 0; i < len; i++)
                {
                    if (sizeKnown && total >= unpackSize) break;
                    putByte(getByte(rep0 + 1));
                }
            }
            return output.ToArray();
        }
    }
}
