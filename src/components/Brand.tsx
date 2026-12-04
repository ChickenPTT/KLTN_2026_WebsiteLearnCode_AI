/** Logo Mnemonic mới (cắt sát từ /brand/mnemonic-logo.png để hiển thị sắc nét mọi kích thước). */
export function MnemonicMark({ size = 24 }: { size?: number }) {
  return (
    <img
      src="/brand/mnemonic-mark.png"
      width={size}
      height={size}
      alt="Mnemonic"
      decoding="async"
      style={{
        display: 'inline-block',
        verticalAlign: 'middle',
        width: size,
        height: size,
        objectFit: 'contain',
        borderRadius: Math.round(size * 0.24),
      }}
    />
  );
}

export function Brand({ size = 28 }: { size?: number }) {
  return (
    <span className="brand">
      <span className="brand-mark"><MnemonicMark size={size} /></span>
      <span className="brand-text">Mnemonic</span>
    </span>
  );
}
