import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { useInventory, useLoad } from './InventoryContext.jsx';

export async function savePhoto(api, id, photo) {
  const path = '/products/' + id + '/image';
  if (photo === null) return api(path, { method: 'DELETE' });

  const body = new FormData();
  body.append('image', photo);
  return api(path, { method: 'PUT', body });
}

export function ProductPhoto({ product, photo, onInvalid }) {
  const { api, revision } = useInventory();
  const showSaved = photo === undefined && product?.hasImage;
  const path = showSaved ? '/products/' + (product.id || product.productId) + '/image' : null;
  const { data } = useLoad(api, path, revision);
  const blob = showSaved ? data : photo;
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (!blob) {
      setUrl('');
      return;
    }
    const source = URL.createObjectURL(blob);
    setUrl(source);
    return () => URL.revokeObjectURL(source);
  }, [blob]);

  return <span className="photo">
    {url ? <img src={url} alt="" onError={() => {
      setUrl('');
      if (photo) onInvalid('Choose a readable image.');
    }} onLoad={event => {
      const { naturalWidth, naturalHeight } = event.currentTarget;
      if (photo && (naturalWidth > 6000 || naturalHeight > 6000 || naturalWidth * naturalHeight > 24000000)) {
        onInvalid('Use up to 6000 px per side and 24 megapixels.');
      }
    }} /> : <Icon name="box" size={19} />}
  </span>;
}

export function PhotoField({ product, photo, setPhoto, error, setError }) {
  const input = useRef(null);
  const hasPhoto = photo || (photo === undefined && product?.hasImage);

  function choose(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError('Choose a JPEG, PNG or WebP up to 2 MB.');
      return;
    }
    setError('');
    setPhoto(file);
  }

  return <div>
    <div className="photo-field">
      <ProductPhoto product={product} photo={photo} onInvalid={setError} />
      <div>
        <strong>Product image</strong>
        <small>JPEG, PNG or WebP · Max 2 MB</small>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choose} />
        <button className="link" type="button" onClick={() => input.current.click()}>
          {hasPhoto ? 'Replace image' : 'Choose image'}
        </button>
        {hasPhoto && <button type="button" className="link remove-photo" onClick={() => {
          setPhoto(product?.hasImage ? null : undefined);
          setError('');
        }}>Remove</button>}
        {(photo === null || error) && <button type="button" className="link" onClick={() => {
          setPhoto(undefined);
          setError('');
        }}>Reset</button>}
      </div>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
}
