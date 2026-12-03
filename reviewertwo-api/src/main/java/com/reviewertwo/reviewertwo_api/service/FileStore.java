package com.reviewertwo.reviewertwo_api.service;

public interface FileStore {
    void save(String key, byte[] data);
    byte[] read(String key);
    void delete(String key);
}