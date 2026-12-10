export default function ProductImage({ imageUrl, name }) {
  return (
    <div className="product-image-box">
      {imageUrl ? (
        <img src={imageUrl} alt={name} />
      ) : (
        <span>No image</span>
      )}
    </div>
  );
}
