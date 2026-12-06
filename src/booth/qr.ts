import QRCode from 'qrcode';

export async function generateBoothQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: 'svg',
    margin: 1,
    width: 156,
    color: {
      dark: '#070D19',
      light: '#F8FAFC',
    },
  });
}
